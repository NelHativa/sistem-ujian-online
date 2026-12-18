import { prisma } from './db';
import { sesiMasihAktif } from './auth';
import { pelanggaranBerat } from './kunciLayar';
import { getPengaturan } from './settings';
import { batasUnggahFoto, durasiUnggahEfektif } from './unggahFoto';
import { batasEdit, batasKumpul, bukaMasuk, faseSesi, toleransiSesi } from './waktu';

export type StatusPeserta = 'BELUM_MASUK' | 'MENGERJAKAN' | 'SUDAH_KUMPUL' | 'TIDAK_HADIR';

/**
 * Data tabel Pantau (polling 5 detik). #17/P3-44: jumlah dijawab dan aktivitas terakhir dibaca dari ringkasan di PesertaSesi
 * (diisi route jawaban, catatLog/tulisLog, dan kumpulkanPeserta), bukan dari tabel Jawaban dan LogAktivitas. Ketiga query tidak saling bergantung.
 */
export async function dataPantau(sesiId: number) {
  const [peserta, sesi, login] = await Promise.all([
    prisma.pesertaSesi.findMany({
      where: { sesiId },
      include: { siswa: { select: { nama: true, noUrut: true, nis: true } }, kelas: { select: { nama: true } } },
      orderBy: [{ kelasId: 'asc' }, { siswa: { noUrut: 'asc' } }],
    }),
    prisma.sesiUjian.findUnique({ where: { id: sesiId }, select: { rincianDihapusAt: true, paket: { select: { _count: { select: { soal: true } } } } } }),
    prisma.$queryRaw<{ akunId: number; aktif: boolean; lastSeen: Date }[]>`SELECT "akunId", aktif, "lastSeen" FROM "SesiLogin"
      WHERE "akunTipe" = 'SISWA' AND aktif AND "akunId" IN (SELECT "siswaId" FROM "PesertaSesi" WHERE "sesiId" = ${sesiId})`,
  ]);
  const totalSoal = sesi?.paket._count.soal ?? 0;
  // Setelah purge tahun ajaran jawabannya sudah tidak ada, jadi jumlah dijawab null ("—"), bukan 0.
  const dihapus = !!sesi?.rincianDihapusAt;
  const loginAktif = new Set(login.filter(sesiMasihAktif).map((l) => l.akunId));
  const now = Date.now();

  const baris = peserta.map((p) => {
    const status: StatusPeserta = p.jamKumpul ? 'SUDAH_KUMPUL' : p.jamMasuk ? 'MENGERJAKAN' : p.kehadiran === 'TIDAK_HADIR' ? 'TIDAK_HADIR' : 'BELUM_MASUK';
    const online = status === 'MENGERJAKAN' && !!p.lastSeen && now - p.lastSeen.getTime() < 25_000;
    return {
      id: p.id,
      siswaId: p.siswaId,
      nama: p.siswa.nama,
      noUrut: p.siswa.noUrut,
      nis: p.siswa.nis,
      kelas: p.kelas.nama,
      status,
      kehadiran: p.kehadiran,
      jamMasuk: p.jamMasuk?.toISOString() ?? null,
      jamKumpul: p.jamKumpul?.toISOString() ?? null,
      caraKumpul: p.caraKumpul,
      dijawab: dihapus ? null : p.jumlahDijawab,
      totalSoal,
      pelanggaran: p.pelanggaran,
      sedangKeluar: !!p.sedangKeluarSejak && !p.jamKumpul,
      online,
      loginAktif: loginAktif.has(p.siswaId),
      perangkat: p.perangkat,
      aktivitas: p.aktivitasKode && p.aktivitasWaktu ? { kode: p.aktivitasKode, waktu: p.aktivitasWaktu.toISOString() } : null,
      // Sudah memasukkan token di ruang tunggu tetapi belum masuk ujian, beda dengan yang belum datang sama sekali.
      diRuangTunggu: status === 'BELUM_MASUK' && !!p.masukRuangTungguAt,
    };
  });
  const hitung = (s: StatusPeserta) => baris.filter((b) => b.status === s).length;
  return {
    baris,
    ringkas: {
      terdaftar: baris.length,
      belumMasuk: hitung('BELUM_MASUK'),
      mengerjakan: hitung('MENGERJAKAN'),
      sudahKumpul: hitung('SUDAH_KUMPUL'),
      tidakHadir: hitung('TIDAK_HADIR'),
      online: baris.filter((b) => b.online).length,
      pelanggar: baris.filter((b) => pelanggaranBerat(b.pelanggaran)).length,
    },
  };
}

/** Isi respons API pantau (dipakai admin dan guru pengawas). Tidak memuat isi soal maupun kunci jawaban. */
export async function responsPantau(sesi: {
  id: number;
  token: string;
  mulai: Date;
  selesai: Date;
  ditutupAt: Date | null;
  paketId: number;
  durasiUnggahMenit: number | null;
  masukAwalMenit: number;
  toleransiKumpulMenit: number;
  paket: { status: string };
}) {
  // Jo #2: jendela unggah foto hitungan, hanya relevan bila paket punya soal hitungan.
  const [pengaturan, d, jumlahHitungan] = await Promise.all([
    getPengaturan(),
    dataPantau(sesi.id),
    prisma.soal.count({ where: { paketId: sesi.paketId, hitungan: true } }),
  ]);
  const t = toleransiSesi(sesi, pengaturan);
  const perluUnggah = jumlahHitungan > 0;
  const durasi = durasiUnggahEfektif(sesi.durasiUnggahMenit, pengaturan.durasiUnggahFotoMenit);
  return {
    serverNow: new Date().toISOString(),
    sesi: {
      id: sesi.id,
      token: sesi.token,
      fase: faseSesi(sesi, t),
      paketFinal: sesi.paket.status === 'FINAL',
      mulai: sesi.mulai.toISOString(),
      selesai: sesi.selesai.toISOString(),
      batasEdit: batasEdit(sesi.selesai, t).toISOString(),
      batasKumpul: batasKumpul(sesi.selesai, t).toISOString(),
      ditutup: !!sesi.ditutupAt,
      bukaMasuk: bukaMasuk(sesi).toISOString(),
      masukAwalMenit: sesi.masukAwalMenit,
      toleransiKumpulMenit: sesi.toleransiKumpulMenit,
      toleransiEditMenit: t.toleransiEditMenit,
    },
    unggahHitungan: {
      perlu: perluUnggah,
      menit: durasi.menit,
      bawaan: durasi.bawaan,
      batas: batasUnggahFoto(sesi.selesai, durasi.menit).toISOString(),
    },
    ...d,
  };
}
