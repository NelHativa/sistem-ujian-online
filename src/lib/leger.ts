// Leger nilai (admin): Nilai Akhir semua mapel satu kelas pada satu periode dan jenis ujian, beserta ekspor Excel.
// Di layar dan di Excel istilahnya "Daftar nilai" (Saran #10); nama di kode dan alamat /admin/leger tetap.
import { gabungLeger, susunLeger, type SelLeger } from './aturanNilai';
import { LABEL_SEMESTER, labelPeriode, periodeSesi, samaPeriode, urutPeriode, type Periode } from './aturanPeriode';
import { prisma } from './db';
import { jam, LABEL_JENIS_UJIAN, tanggal } from './format';
import { bukuKerja, FONT_JUDUL, gayaKepala } from './gayaExcel';
import { daftarPeriode } from './periode';
import { pesertaKelas } from './rekap';
import { getPengaturan } from './settings';

export type KolomLeger = {
  mapelId: number;
  mapel: string;
  sesiId: number;
  guru: string;
  ditutup: boolean;
  dikunci: boolean;
  /** Banyak sesi Reguler mapel ini pada periode & jenis yang sama; yang dipakai sesi terakhir. */
  jumlahSesi: number;
  nilai: Map<number, SelLeger>;
};

/** Isi parameter `kelas` untuk pilihan "Tanpa Filter": semua kelas di grup admin. */
export const SEMUA_KELAS = 'semua';

/** Periode yang punya sesi Reguler untuk salah satu kelas ini, terbaru dulu. */
export async function daftarPeriodeKelas(...kelasIds: number[]) {
  const [sesi, daftar] = await Promise.all([
    prisma.sesiUjian.findMany({ where: { tipe: 'REGULER', kelas: { some: { kelasId: { in: kelasIds } } } }, select: { mulai: true } }),
    daftarPeriode(),
  ]);
  const unik: Periode[] = [];
  for (const s of sesi) {
    const p = periodeSesi(s, daftar);
    if (!unik.some((u) => samaPeriode(u, p))) unik.push(p);
  }
  return unik.sort(urutPeriode);
}

/** Daftar siswanya = peserta sesi Reguler periode dan jenis ini menurut kelas saat ujian (P3-05), bukan penghuni kelas sekarang. */
export async function legerKelas(kelasId: number, periode: Periode, jenis: string) {
  const [kelas, semua, daftar] = await Promise.all([
    prisma.kelas.findUniqueOrThrow({ where: { id: kelasId } }),
    prisma.sesiUjian.findMany({
      where: { tipe: 'REGULER', kelas: { some: { kelasId } }, paket: { jenisUjian: jenis } },
      include: { paket: { include: { mapel: true } }, kelas: { where: { kelasId } } },
      orderBy: { mulai: 'asc' },
    }),
    daftarPeriode(),
  ]);
  const sesiPeriode = semua.filter((s) => samaPeriode(periodeSesi(s, daftar), periode));
  const siswa = await prisma.siswa.findMany({
    where: { peserta: { some: { kelasId, sesiId: { in: sesiPeriode.map((s) => s.id) } } } },
    orderBy: [{ noUrut: 'asc' }, { nama: 'asc' }],
    select: { id: true, noUrut: true, nama: true, nis: true },
  });
  const perMapel = new Map<number, typeof semua>();
  for (const s of sesiPeriode) perMapel.set(s.paket.mapelId, [...(perMapel.get(s.paket.mapelId) ?? []), s]);
  // P3-47: leger hanya butuh kehadiran dan Nilai Akhir, jadi memakai pesertaKelas() (tanpa soal dan jawaban), semua mapel bersamaan.
  const kolom: KolomLeger[] = await Promise.all(
    [...perMapel.values()].map(async (daftar) => {
      const s = daftar[daftar.length - 1];
      // pesertaKelas() sudah memakai baris susulan untuk siswa yang ikut susulan (SUS-04).
      const r = await pesertaKelas(s.id, kelasId);
      const nilai = new Map<number, SelLeger>();
      for (const b of r.baris) {
        nilai.set(b.siswa.id, b.nilaiAkhir != null ? { keadaan: 'NILAI', nilai: b.nilaiAkhir } : b.jamMasuk ? { keadaan: 'BELUM_DINILAI' } : { keadaan: 'TIDAK_HADIR' });
      }
      return {
        mapelId: s.paket.mapelId,
        mapel: s.paket.mapel.nama,
        sesiId: s.id,
        guru: r.guruPengampu,
        ditutup: !!s.ditutupAt,
        dikunci: !!s.kelas[0]?.nilaiDikunciAt,
        jumlahSesi: daftar.length,
        nilai,
      };
    }),
  );
  kolom.sort((a, b) => a.mapel.localeCompare(b.mapel, 'id'));
  return { kelas, siswa, kolom, baris: susunLeger(siswa, kolom) };
}

/** Leger beberapa kelas dalam satu tabel, urut menurut `kelasIds`. Dimuat bergiliran supaya banyak kelas tidak menghabiskan koneksi DB. */
export async function legerGabungan(kelasIds: number[], periode: Periode, jenis: string) {
  const daftar: Awaited<ReturnType<typeof legerKelas>>[] = [];
  for (const id of kelasIds) daftar.push(await legerKelas(id, periode, jenis));
  return gabungLeger(daftar);
}

const statusKolom = (k: { ditutup: boolean; dikunci: boolean }) => (!k.ditutup ? 'Sesi belum ditutup' : k.dikunci ? 'Dikunci' : 'Belum dikunci');

/** Status kunci satu mapel. Kunci berlaku per kelas, jadi mapel di beberapa kelas ditulis "2/3 kelas dikunci". */
export const statusMapel = (k: { jumlahKelas: number; terkunci: number; ditutup: boolean }) =>
  k.jumlahKelas === 1 || k.terkunci === k.jumlahKelas ? statusKolom({ ditutup: k.ditutup, dikunci: k.terkunci > 0 }) : `${k.terkunci}/${k.jumlahKelas} kelas dikunci`;

const isiSel = (c: SelLeger) => (c.keadaan === 'NILAI' ? c.nilai : c.keadaan === 'BELUM_DINILAI' ? 'belum' : c.keadaan === 'TIDAK_HADIR' ? 'TH' : '');

/** `pilihan` = id satu kelas, atau daftar id kelas ("Tanpa Filter", dengan kolom Kelas). */
export async function buatExcelLeger(pilihan: number | number[], periode: Periode, jenis: string, pengekspor: string) {
  const semua = Array.isArray(pilihan);
  const L = await legerGabungan(semua ? pilihan : [pilihan], periode, jenis);
  const namaKelas = semua ? 'Semua Kelas' : (await prisma.kelas.findUniqueOrThrow({ where: { id: pilihan } })).nama;
  const t = await getPengaturan();
  const jenisLabel = LABEL_JENIS_UJIAN[jenis] ?? jenis;
  const wb = bukuKerja(t.namaSekolah);
  const ws = wb.addWorksheet('Daftar Nilai');
  const kol = ['No.', ...(semua ? ['Kelas'] : []), 'No. Urut', 'NIS', 'Nama Siswa', ...L.kolom.map((k) => k.mapel), 'Rata-rata'];
  const lebar = Math.max(kol.length, 6);

  ws.mergeCells(1, 1, 1, lebar);
  const judul = ws.getCell(1, 1);
  judul.value = `Daftar Nilai ${jenisLabel} ${namaKelas}`;
  judul.font = FONT_JUDUL;
  const info: [string, string][] = [
    ['Sekolah', t.namaSekolah],
    ['Tahun ajaran / semester', labelPeriode(periode)],
    ['Jenis ujian', jenisLabel],
    ['Kelas', namaKelas],
    ['Diekspor', `${tanggal(new Date())} ${jam(new Date())} oleh ${pengekspor}`],
  ];
  info.forEach(([k, v], i) => {
    ws.mergeCells(i + 2, 1, i + 2, 3);
    ws.getCell(i + 2, 1).value = k;
    ws.getCell(i + 2, 1).font = { bold: true };
    ws.mergeCells(i + 2, 4, i + 2, lebar);
    ws.getCell(i + 2, 4).value = v;
  });

  const r0 = info.length + 3;
  const kepala = ws.getRow(r0);
  kepala.values = kol;
  gayaKepala(kepala, { tinggi: 32 });
  const status = ws.getRow(r0 + 1);
  status.values = ['', ...(semua ? [''] : []), '', '', 'Status nilai', ...L.kolom.map(statusMapel), ''];
  status.font = { italic: true, size: 9 };
  L.baris.forEach((b, i) => {
    ws.getRow(r0 + 2 + i).values = [i + 1, ...(semua ? [b.kelas.nama] : []), b.siswa.noUrut, b.siswa.nis, b.siswa.nama, ...b.sel.map(isiSel), b.rataRata ?? ''];
  });
  ws.getCell(r0 + 3 + L.baris.length, 1).value =
    'Keterangan: TH = tidak hadir; "belum" = mengikuti ujian tetapi Nilai Akhir belum diisi; kosong = bukan peserta sesi mapel itu. Rata-rata dihitung dari nilai yang ada.';

  [6, ...(semua ? [12] : []), 9, 14, 30, ...L.kolom.map(() => (semua ? 18 : 12)), 11].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.views = [{ state: 'frozen', xSplit: semua ? 5 : 4, ySplit: r0 + 1 }];
  ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${r0}:${r0 + 1}` };

  const nama = `Daftar-Nilai_${jenis}_${namaKelas.replace(/\s+/g, '-')}_${periode.tahunAjaran.replace('/', '-')}_${LABEL_SEMESTER[periode.semester]}.xlsx`;
  return { nama, buffer: await wb.xlsx.writeBuffer() };
}
