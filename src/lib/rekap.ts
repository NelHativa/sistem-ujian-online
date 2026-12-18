import { pilihPesertaPerSiswa } from './aturanNilai';
import { prisma } from './db';
import { poinEsaiDariJson } from './kolomJson';
import { idInduk } from './kunciNilai';
import { hitungNilai, parseIsi } from './penilaian';

/**
 * Daftar peserta satu kelas pada satu sesi beserta susulannya, tanpa soal dan jawaban (P3-47).
 * Untuk pemanggil yang hanya butuh kehadiran dan nilai: leger, kunci nilai, navigasi koreksi, koreksi per nomor.
 * Siswa yang ikut susulan memakai baris susulan (SUS-04).
 * Daftar siswanya menurut kelas saat ujian (PesertaSesi.kelasId, P3-05), jadi siswa yang sudah pindah kelas tetap ada di sini.
 */
export async function pesertaKelas(sesiId: number, kelasId: number) {
  const sesi = await prisma.sesiUjian.findUniqueOrThrow({ where: { id: sesiId }, include: { paket: { include: { mapel: true, guru: true } } } });
  const keluarga = { OR: [{ id: idInduk(sesi) }, { sesiIndukId: idInduk(sesi) }] };
  const [semuaSesi, kelas, siswa, peserta, penugasan] = await Promise.all([
    prisma.sesiUjian.findMany({ where: keluarga, include: { paket: true }, orderBy: { mulai: 'asc' } }),
    prisma.kelas.findUniqueOrThrow({ where: { id: kelasId } }),
    prisma.siswa.findMany({ where: { peserta: { some: { kelasId, sesi: keluarga } } }, orderBy: [{ noUrut: 'asc' }, { nama: 'asc' }] }),
    // Diurutkan menurut jam mulai sesi supaya "susulan terakhir" di pilihPesertaPerSiswa() pasti, tidak bergantung urutan fisik tabel.
    prisma.pesertaSesi.findMany({
      where: { sesi: keluarga, kelasId },
      include: { nilai: true },
      orderBy: [{ sesi: { mulai: 'asc' } }, { id: 'asc' }],
    }),
    prisma.penugasan.findFirst({ where: { kelasId, mapelId: sesi.paket.mapelId }, include: { guru: true } }),
  ]);
  const tipeSesi = new Map(semuaSesi.map((s) => [s.id, s.tipe]));

  const baris = pilihPesertaPerSiswa(siswa, peserta, tipeSesi).map(({ siswa: s, peserta: p }) => ({
    pesertaId: p.id,
    sesiId: p.sesiId,
    siswa: s,
    tipeSesi: tipeSesi.get(p.sesiId)!,
    kehadiran: p.kehadiran,
    jamMasuk: p.jamMasuk,
    jamKumpul: p.jamKumpul,
    caraKumpul: p.caraKumpul,
    nilaiAkhir: p.nilai?.nilaiAkhir ?? null,
    sudahDikoreksi: p.nilai?.nilaiAkhir != null,
    pelanggaran: p.pelanggaran,
    durasiKeluarDetik: p.durasiKeluarDetik,
    sirine: p.sirine,
    catatan: p.nilai?.catatan ?? null,
    poinEsai: poinEsaiDariJson(p.nilai?.poinEsai),
  }));

  return { sesi, semuaSesi, kelas, baris, guruPengampu: penugasan?.guru.nama ?? sesi.paket.guru.nama };
}

/**
 * REKAP-01: kumpulkan nilai per kelas per mapel (sesi reguler + susulan dengan paket mapel/jenis/tingkat yang sama).
 * pesertaKelas() ditambah soal dan jawaban (dimuat bersamaan) untuk skor objektif dan Nilai Saran.
 * `soal` adalah soal paket milik `sesiId`, opsi terurut; `baris[].jawaban` dipakai ulang oleh analisis butir.
 */
export async function rekapKelas(sesiId: number, kelasId: number) {
  const r = await pesertaKelas(sesiId, kelasId);
  const [semuaSoal, semuaJawaban] = await Promise.all([
    prisma.soal.findMany({
      where: { paketId: { in: [...new Set(r.semuaSesi.map((s) => s.paketId))] } },
      include: { opsi: { orderBy: { urutan: 'asc' } } },
      orderBy: { nomor: 'asc' },
    }),
    prisma.jawaban.findMany({ where: { pesertaId: { in: r.baris.map((b) => b.pesertaId) } }, select: { pesertaId: true, soalId: true, isi: true } }),
  ]);
  const soalPerPaket = new Map<number, typeof semuaSoal>();
  for (const s of semuaSoal) soalPerPaket.set(s.paketId, [...(soalPerPaket.get(s.paketId) ?? []), s]);
  const jawabanPerPeserta = new Map<number, Map<number, unknown>>();
  for (const j of semuaJawaban) {
    const m = jawabanPerPeserta.get(j.pesertaId) ?? new Map<number, unknown>();
    m.set(j.soalId, parseIsi(j.isi));
    jawabanPerPeserta.set(j.pesertaId, m);
  }
  const sesiPerId = new Map(r.semuaSesi.map((s) => [s.id, s]));

  const baris = r.baris.map((b) => {
    const paket = sesiPerId.get(b.sesiId)!.paket;
    const soal = soalPerPaket.get(paket.id) ?? [];
    const jawaban = jawabanPerPeserta.get(b.pesertaId) ?? new Map<number, unknown>();
    const h = hitungNilai(soal, jawaban, b.poinEsai, paket);
    // Setelah purge tahun ajaran jawabannya sudah tidak ada, jadi kolom turunannya null ("—"), bukan 0. Nilai Akhir tetap ada.
    const rincianDihapus = sesiPerId.get(b.sesiId)!.rincianDihapusAt !== null;
    return {
      ...b,
      rincianDihapus,
      dijawab: rincianDihapus ? null : h.dijawab,
      totalSoal: soal.length,
      skorObjektif: rincianDihapus ? null : h.skorObjektif,
      totalObjektif: h.totalObjektif,
      nilaiSaran: b.jamMasuk && !rincianDihapus ? h.nilaiSaran : null,
      jawaban,
    };
  });

  return { ...r, baris, soal: soalPerPaket.get(r.sesi.paketId) ?? [] };
}
