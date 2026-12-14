// Pekerjaan terjadwal di server: paksa kumpul & menutup sesi (WAKTU-03, ABS-04).
// Berjalan di server sehingga tidak bergantung pada HP siswa yang masih online.
// Dua cara menjalankan: di dalam aplikasi (dev, lewat instrumentation.ts) atau sebagai proses terpisah (`npm run penjadwal`, produksi).
import type { Prisma } from '@prisma/client';
import { prisma } from './db';
import { ArgumenLog, dataLog } from './log';
import { getPengaturan } from './settings';
import { batasKumpul, toleransiSesi } from './waktu';

export const INTERVAL_SAPU_MS = 5_000;

export type ModePenjadwal = 'aplikasi' | 'terpisah';

type Tx = Prisma.TransactionClient;
type CaraKumpulPaksa = 'OTOMATIS' | 'PAKSA_ADMIN';
type AktorKumpul = Omit<ArgumenLog, 'kode' | 'pesertaId'>;

const KODE_KUMPUL: Record<CaraKumpulPaksa, string> = {
  OTOMATIS: 'KUMPUL_OTOMATIS',
  PAKSA_ADMIN: 'KUMPUL_PAKSA_ADMIN',
};

let berjalan = false;

/** Menutup sesi yang sudah lewat batas kumpul. Mengembalikan jumlah sesi yang ditutup oleh putaran ini. */
export async function sapuSesi(now = new Date()): Promise<number> {
  if (berjalan) return 0;
  berjalan = true;
  try {
    const pengaturan = await getPengaturan();
    // WAKTU-05: toleransi kumpul per sesi. Kandidat = sesi terbuka yang jam selesainya sudah lewat; batas pastinya dihitung per sesi.
    const kandidat = await prisma.sesiUjian.findMany({
      where: { ditutupAt: null, selesai: { lte: now } },
      select: { id: true, selesai: true, toleransiKumpulMenit: true },
    });
    let ditutup = 0;
    for (const sesi of kandidat) {
      if (now < batasKumpul(sesi.selesai, toleransiSesi(sesi, pengaturan))) continue;
      if (await tutupSesi(sesi.id, now)) ditutup++;
    }
    return ditutup;
  } finally {
    berjalan = false;
  }
}

/**
 * Menutup satu sesi dalam satu transaksi. Mengembalikan true bila pemanggil ini yang menutupnya.
 * Setiap update memakai syarat status di WHERE, sehingga aman bila dijalankan dua kali atau bersamaan:
 * PostgreSQL mengevaluasi ulang WHERE setelah menunggu kunci baris, jadi siswa yang sudah kumpul tidak tertimpa.
 */
export async function tutupSesi(sesiId: number, now = new Date()): Promise<boolean> {
  return prisma.$transaction(
    async (tx) => {
      const belumKumpul = await tx.pesertaSesi.findMany({
        where: { sesiId, jamMasuk: { not: null }, jamKumpul: null },
        select: { id: true },
      });
      await kumpulkanPeserta(tx, {
        pesertaIds: belumKumpul.map((p) => p.id),
        cara: 'OTOMATIS',
        now,
        aktor: { aktorTipe: 'SISTEM', sesiId, data: {} },
      });
      await tx.pesertaSesi.updateMany({
        where: { sesiId, jamMasuk: null, kehadiran: 'BELUM' },
        data: { kehadiran: 'TIDAK_HADIR' },
      });
      const { count } = await tx.sesiUjian.updateMany({
        where: { id: sesiId, ditutupAt: null },
        data: { ditutupAt: now },
      });
      if (count === 0) return false;
      await tx.logAktivitas.create({ data: dataLog({ kode: 'SESI_DITUTUP', aktorTipe: 'SISTEM', sesiId, data: {} }) });
      return true;
    },
    { timeout: 30_000 },
  );
}

/**
 * Mengumpulkan peserta tanpa menimpa kumpul yang sudah ada (WAKTU-03, ABS-04).
 * Log hanya ditulis untuk peserta yang benar-benar berubah (count 1). Mengembalikan id yang dikumpulkan.
 */
export async function kumpulkanPeserta(
  tx: Tx,
  args: { pesertaIds: number[]; cara: CaraKumpulPaksa; now: Date; aktor: AktorKumpul },
): Promise<number[]> {
  const dikumpulkan: number[] = [];
  for (const id of args.pesertaIds) {
    const { count } = await tx.pesertaSesi.updateMany({
      where: { id, jamMasuk: { not: null }, jamKumpul: null },
      data: { jamKumpul: args.now, caraKumpul: args.cara, sedangKeluarSejak: null },
    });
    if (count === 1) dikumpulkan.push(id);
  }
  if (dikumpulkan.length) {
    await tx.logAktivitas.createMany({
      data: dikumpulkan.map((pesertaId) => dataLog({ ...args.aktor, kode: KODE_KUMPUL[args.cara], pesertaId })),
    });
  }
  return dikumpulkan;
}

/** Satu putaran penjadwal: menyapu sesi, lalu mencatat detak di StatusLayanan. Galat menyapu diteruskan ke pemanggil. */
export async function putaranPenjadwal(mode: ModePenjadwal, now = new Date()): Promise<number> {
  const sesiDitutup = await sapuSesi(now);
  await catatDetak(mode, now, sesiDitutup);
  return sesiDitutup;
}

/** Kegagalan mencatat detak tidak boleh menghentikan penjadwal. */
async function catatDetak(mode: ModePenjadwal, now: Date, sesiDitutup: number) {
  const info = { mode, pid: process.pid, sesiDitutup };
  try {
    await prisma.statusLayanan.upsert({
      where: { nama: 'penjadwal' },
      create: { nama: 'penjadwal', terakhir: now, info },
      update: { terakhir: now, info },
    });
  } catch (e) {
    console.error('[penjadwal] gagal mencatat detak', e);
  }
}

export function mulaiPenjadwal() {
  const g = globalThis as unknown as { __penjadwalUjian?: NodeJS.Timeout };
  if (g.__penjadwalUjian) return;
  g.__penjadwalUjian = setInterval(() => {
    putaranPenjadwal('aplikasi').catch((e) => console.error('[penjadwal] gagal menyapu sesi', e));
  }, INTERVAL_SAPU_MS);
  console.log(`[penjadwal] paksa kumpul & penutupan sesi aktif di dalam aplikasi (tiap ${INTERVAL_SAPU_MS / 1000} detik)`);
}
