import { prisma } from './db';
import { sesiMasihAktif } from './auth';
import { sudahDijawab, parseIsi } from './penilaian';
import { getPengaturan } from './settings';
import { batasUnggahFoto, durasiUnggahEfektif } from './unggahFoto';
import { batasEdit, batasKumpul, bukaMasuk, faseSesi, toleransiSesi } from './waktu';

export type StatusPeserta = 'BELUM_MASUK' | 'MENGERJAKAN' | 'SUDAH_KUMPUL' | 'TIDAK_HADIR';

export async function dataPantau(sesiId: number) {
  const peserta = await prisma.pesertaSesi.findMany({
    where: { sesiId },
    include: { siswa: { include: { kelas: true } }, jawaban: { select: { isi: true, soal: { select: { tipe: true } } } } },
    orderBy: [{ siswa: { kelasId: 'asc' } }, { siswa: { noUrut: 'asc' } }],
  });
  const totalSoal = await prisma.soal.count({ where: { paket: { sesi: { some: { id: sesiId } } } } });
  const login = await prisma.sesiLogin.findMany({ where: { akunTipe: 'SISWA', akunId: { in: peserta.map((p) => p.siswaId) }, aktif: true } });
  const loginAktif = new Set(login.filter(sesiMasihAktif).map((l) => l.akunId));
  const logs = await prisma.logAktivitas.findMany({
    where: { sesiId, pesertaId: { not: null } },
    orderBy: { id: 'desc' },
    take: 600,
    select: { pesertaId: true, kode: true, waktu: true },
  });
  const terakhir = new Map<number, { kode: string; waktu: Date }>();
  for (const l of logs) if (l.pesertaId && !terakhir.has(l.pesertaId)) terakhir.set(l.pesertaId, l);
  const now = Date.now();

  const baris = peserta.map((p) => {
    const status: StatusPeserta = p.jamKumpul ? 'SUDAH_KUMPUL' : p.jamMasuk ? 'MENGERJAKAN' : p.kehadiran === 'TIDAK_HADIR' ? 'TIDAK_HADIR' : 'BELUM_MASUK';
    const online = status === 'MENGERJAKAN' && !!p.lastSeen && now - p.lastSeen.getTime() < 25_000;
    const t = terakhir.get(p.id);
    return {
      id: p.id,
      siswaId: p.siswaId,
      nama: p.siswa.nama,
      noUrut: p.siswa.noUrut,
      nis: p.siswa.nis,
      kelas: p.siswa.kelas.nama,
      status,
      kehadiran: p.kehadiran,
      jamMasuk: p.jamMasuk?.toISOString() ?? null,
      jamKumpul: p.jamKumpul?.toISOString() ?? null,
      caraKumpul: p.caraKumpul,
      dijawab: p.jawaban.filter((j) => sudahDijawab(j.soal.tipe, parseIsi(j.isi))).length,
      totalSoal,
      pelanggaran: p.pelanggaran,
      sedangKeluar: !!p.sedangKeluarSejak && !p.jamKumpul,
      online,
      loginAktif: loginAktif.has(p.siswaId),
      perangkat: p.perangkat,
      aktivitas: t ? { kode: t.kode, waktu: t.waktu.toISOString() } : null,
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
      pelanggar: baris.filter((b) => b.pelanggaran >= 3).length,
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
  const pengaturan = await getPengaturan();
  const t = toleransiSesi(sesi, pengaturan);
  const d = await dataPantau(sesi.id);
  // Jo #2: jendela unggah foto hitungan, hanya relevan bila paket punya soal hitungan.
  const perluUnggah = (await prisma.soal.count({ where: { paketId: sesi.paketId, hitungan: true } })) > 0;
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
