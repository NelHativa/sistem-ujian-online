// Pekerjaan terjadwal di server: paksa kumpul & menutup sesi (WAKTU-03, ABS-04).
// Berjalan di server sehingga tidak bergantung pada HP siswa yang masih online.
// Dua cara menjalankan: di dalam aplikasi (dev, lewat instrumentation.ts) atau sebagai proses terpisah (`npm run penjadwal`, produksi).
import type { Prisma } from '@prisma/client';
import { prisma } from './db';
import { ArgumenLog, dataLog, tulisLog } from './log';
import { buangCatatanLogin, retensiLog } from './pembersihan';
import { perluPemeliharaan } from './retensi';
import { batasKumpul } from './waktu';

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
    // WAKTU-05: toleransi kumpul per sesi. Kandidat = sesi terbuka yang jam selesainya sudah lewat; batas pastinya dihitung per sesi.
    const kandidat = await prisma.sesiUjian.findMany({
      where: { ditutupAt: null, selesai: { lte: now } },
      select: { id: true, selesai: true, toleransiKumpulMenit: true },
    });
    let ditutup = 0;
    for (const sesi of kandidat) {
      if (now < batasKumpul(sesi.selesai, sesi)) continue;
      if (await tutupSesi(sesi.id, now)) ditutup++;
    }
    return ditutup;
  } finally {
    berjalan = false;
  }
}

/**
 * Menutup satu sesi dalam satu transaksi. Mengembalikan true bila pemanggil ini yang menutupnya.
 * Baris sesi dikunci (FOR UPDATE, kunci yang sama dengan ubah jam di ubahSesi.ts), lalu status dan batas kumpulnya dibaca ulang: sesi yang jam selesainya
 * baru saja diperpanjang admin, atau yang sudah ditutup pemanggil lain, tidak disentuh. Setiap update tetap memakai syarat status di WHERE, sehingga siswa
 * yang sudah kumpul tidak tertimpa.
 */
export async function tutupSesi(sesiId: number, now = new Date()): Promise<boolean> {
  return prisma.$transaction(
    async (tx) => {
      const [sesi] = await tx.$queryRaw<{ selesai: Date; toleransiKumpulMenit: number; ditutup: boolean }[]>`SELECT selesai, "toleransiKumpulMenit",
        "ditutupAt" IS NOT NULL AS ditutup FROM "SesiUjian" WHERE id = ${sesiId} FOR UPDATE`;
      if (!sesi || sesi.ditutup || now < batasKumpul(sesi.selesai, sesi)) return false;
      const belumKumpul = await tx.pesertaSesi.findMany({
        where: { sesiId, jamMasuk: { not: null }, jamKumpul: null },
        select: { id: true },
        orderBy: { id: 'asc' },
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
      await tx.sesiUjian.update({ where: { id: sesiId }, data: { ditutupAt: now } });
      await tulisLog(tx, { kode: 'SESI_DITUTUP', aktorTipe: 'SISTEM', sesiId, data: {} });
      return true;
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
}

/**
 * Mengumpulkan peserta tanpa menimpa kumpul yang sudah ada (WAKTU-03, ABS-04).
 * P3-50: satu pernyataan untuk semua peserta. Syarat `jamKumpul: null` di WHERE membuat pemanggil bersamaan tidak mengumpulkan siswa yang sama dua kali,
 * dan log hanya ditulis untuk baris yang benar-benar berubah. Aktivitas terakhir untuk Pantau (#17) diisi di update yang sama, dengan jam log.
 * Mengembalikan id yang dikumpulkan, urut naik.
 */
export async function kumpulkanPeserta(
  tx: Tx,
  args: { pesertaIds: number[]; cara: CaraKumpulPaksa; now: Date; aktor: AktorKumpul },
): Promise<number[]> {
  if (!args.pesertaIds.length) return [];
  const kode = KODE_KUMPUL[args.cara];
  const waktu = new Date();
  const berubah = await tx.pesertaSesi.updateManyAndReturn({
    where: { id: { in: args.pesertaIds }, jamMasuk: { not: null }, jamKumpul: null },
    data: { jamKumpul: args.now, caraKumpul: args.cara, sedangKeluarSejak: null, aktivitasKode: kode, aktivitasWaktu: waktu },
    select: { id: true },
  });
  const dikumpulkan = berubah.map((p) => p.id).sort((a, b) => a - b);
  if (dikumpulkan.length) {
    await tx.logAktivitas.createMany({ data: dikumpulkan.map((pesertaId) => dataLog({ ...args.aktor, kode, pesertaId, waktu })) });
  }
  return dikumpulkan;
}

/**
 * Satu putaran penjadwal: menyapu sesi, mencatat detak di StatusLayanan, lalu memulai pemeliharaan berkala tanpa menunggunya. Galat menyapu
 * diteruskan ke pemanggil, tetapi pemeliharaan tetap dijadwalkan (di `finally`); pemeliharaan berjalan di latar dan galatnya tidak pernah sampai ke sini.
 */
export async function putaranPenjadwal(mode: ModePenjadwal, now = new Date()): Promise<number> {
  try {
    const sesiDitutup = await sapuSesi(now);
    await catatDetak(mode, now, sesiDitutup);
    return sesiDitutup;
  } finally {
    mulaiPemeliharaan(now);
  }
}

let pemeliharaanTerakhir: number | null = null;
let pemeliharaanAktif: Promise<void> | null = null;

/**
 * P3-08: retensi log siswa (7 hari setelah nilai dikunci) dan pembuangan PercobaanLogin/Captcha lama, paling sering sekali per jam per proses.
 * Tidak ditunggu putaran, jadi penyapuan sesi dan detak tidak tertunda; satu pemeliharaan tidak pernah tumpang tindih dengan yang lain.
 * Kedua tugas dibungkus try/catch sendiri: kegagalannya hanya dicatat ke console dan dicoba lagi pada jam berikutnya.
 */
function mulaiPemeliharaan(now: Date) {
  if (pemeliharaanAktif || !perluPemeliharaan(pemeliharaanTerakhir, now)) return;
  pemeliharaanTerakhir = now.getTime();
  pemeliharaanAktif = (async () => {
    try {
      const r = await retensiLog({ now });
      if (r.log > 0 || r.gagal > 0) console.log(`[penjadwal] retensi log: ${r.log} log dari ${r.kelas} kelas dihapus, ${r.gagal} kelas gagal`);
    } catch (e) {
      console.error('[penjadwal] retensi log gagal', e);
    }
    try {
      await buangCatatanLogin({ now });
    } catch (e) {
      console.error('[penjadwal] pembuangan catatan login lama gagal', e);
    }
  })().finally(() => {
    pemeliharaanAktif = null;
  });
}

/** Dipakai saat penjadwal berhenti: menunggu pemeliharaan yang sedang berjalan selesai sebelum koneksi database ditutup. */
export async function tungguPemeliharaan() {
  await pemeliharaanAktif;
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
