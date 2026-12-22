// Halaman kesehatan sistem (Raka #14): setiap pemeriksaan berdiri sendiri, jadi satu yang gagal (mis. statfs atau query) hanya menandai barisnya.
import { statfs } from 'fs/promises';
import paket from '../../package.json';
import { detakMerah, diskMerah, keadaanSesi, periksa, type Pemeriksaan } from './aturanKesehatan';
import { prisma } from './db';
import { objekJson } from './kolomJson';
import { FOLDER_DASAR, ukuranFolderUnggahan } from './penyimpanan';
import { MENIT_MS } from './satuanWaktu';

/** Siswa dianggap online bila detaknya masuk dalam jendela ini (sama dengan Pantau). */
const JENDELA_ONLINE_MS = 25_000;
/** Ukuran folder unggahan dihitung ulang paling sering sekali per jendela ini, karena memindai seluruh disk unggahan. */
const UMUR_CACHE_UKURAN_MS = 5 * MENIT_MS;

export type SesiTelat = { id: number; mapel: string; kelas: string; selesai: string };

export type DataKesehatan = {
  waktu: string;
  penjadwal: Pemeriksaan<{ terakhir: string | null; umurDetik: number | null; mode: string | null; merah: boolean }>;
  siswaOnline: Pemeriksaan<number>;
  sesi: Pemeriksaan<{ berlangsung: number; telat: SesiTelat[] }>;
  database: Pemeriksaan<{ ukuran: number }>;
  unggahan: Pemeriksaan<{ ukuran: number; jumlahFile: number; dihitung: string }>;
  disk: Pemeriksaan<{ total: number; sisa: number; persenSisa: number; merah: boolean }>;
  migrasi: Pemeriksaan<{ terakhir: string | null; diterapkan: string | null; gagal: number }>;
  proses: { uptimeDetik: number; versiAplikasi: string; versiNode: string };
};

let cacheUkuran: { nilai: { ukuran: number; jumlahFile: number }; waktu: number } | null = null;
let hitungUkuran: Promise<{ ukuran: number; jumlahFile: number }> | null = null;

/** Ukuran folder unggahan dari cache; pemindaian ulang dibagi oleh permintaan yang datang bersamaan. */
async function ukuranUnggahan(now: Date) {
  if (cacheUkuran && now.getTime() - cacheUkuran.waktu < UMUR_CACHE_UKURAN_MS) return { ...cacheUkuran.nilai, dihitung: new Date(cacheUkuran.waktu).toISOString() };
  hitungUkuran ??= ukuranFolderUnggahan().finally(() => {
    hitungUkuran = null;
  });
  const nilai = await hitungUkuran;
  cacheUkuran = { nilai, waktu: now.getTime() };
  return { ...nilai, dihitung: now.toISOString() };
}

async function penjadwal(now: Date) {
  const s = await prisma.statusLayanan.findUnique({ where: { nama: 'penjadwal' } });
  const umurDetik = s ? Math.max(0, (now.getTime() - s.terakhir.getTime()) / 1000) : null;
  const mode = s ? objekJson(s.info).mode : null;
  return { terakhir: s?.terakhir.toISOString() ?? null, umurDetik, mode: typeof mode === 'string' ? mode : null, merah: detakMerah(umurDetik) };
}

async function sesiTerbuka(now: Date) {
  const sesi = await prisma.sesiUjian.findMany({
    where: { ditutupAt: null, mulai: { lte: now } },
    select: { id: true, mulai: true, selesai: true, toleransiKumpulMenit: true, ditutupAt: true, paket: { select: { mapel: { select: { nama: true } } } }, kelas: { select: { kelas: { select: { nama: true } } } } },
    orderBy: { selesai: 'asc' },
  });
  const keadaan = sesi.map((s) => ({ s, k: keadaanSesi(s, now) }));
  return {
    berlangsung: keadaan.filter((x) => x.k === 'BERLANGSUNG').length,
    telat: keadaan
      .filter((x) => x.k === 'TELAT_DITUTUP')
      .map(({ s }) => ({ id: s.id, mapel: s.paket.mapel.nama, kelas: s.kelas.map((k) => k.kelas.nama).join(', '), selesai: s.selesai.toISOString() })),
  };
}

async function disk() {
  // Folder unggahan bisa belum ada (instalasi baru); disk yang sama dibaca dari folder kerja aplikasi.
  const info = await statfs(FOLDER_DASAR).catch(() => statfs(process.cwd()));
  const total = info.blocks * info.bsize;
  const sisa = info.bavail * info.bsize;
  const persenSisa = total > 0 ? (sisa / total) * 100 : 0;
  return { total, sisa, persenSisa, merah: diskMerah(persenSisa) };
}

async function migrasi() {
  const [terakhir] = await prisma.$queryRaw<{ nama: string; diterapkan: Date }[]>`SELECT migration_name AS nama, finished_at AS diterapkan FROM _prisma_migrations
    WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY finished_at DESC, migration_name DESC LIMIT 1`;
  const [{ gagal }] = await prisma.$queryRaw<[{ gagal: number }]>`SELECT count(*)::int AS gagal FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL`;
  return { terakhir: terakhir?.nama ?? null, diterapkan: terakhir?.diterapkan.toISOString() ?? null, gagal };
}

export async function dataKesehatan(now = new Date()): Promise<DataKesehatan> {
  const [jadwal, siswaOnline, sesi, database, unggahan, ruang, mig] = await Promise.all([
    periksa('penjadwal', () => penjadwal(now)),
    periksa('siswa online', () => prisma.pesertaSesi.count({ where: { sesi: { ditutupAt: null }, jamMasuk: { not: null }, jamKumpul: null, lastSeen: { gte: new Date(now.getTime() - JENDELA_ONLINE_MS) } } })),
    periksa('sesi', () => sesiTerbuka(now)),
    periksa('ukuran database', async () => {
      const [{ ukuran }] = await prisma.$queryRaw<[{ ukuran: bigint }]>`SELECT pg_database_size(current_database()) AS ukuran`;
      return { ukuran: Number(ukuran) };
    }),
    periksa('folder unggahan', () => ukuranUnggahan(now)),
    periksa('disk', disk),
    periksa('migrasi', migrasi),
  ]);
  return {
    waktu: now.toISOString(),
    penjadwal: jadwal,
    siswaOnline,
    sesi,
    database,
    unggahan,
    disk: ruang,
    migrasi: mig,
    proses: { uptimeDetik: Math.round(process.uptime()), versiAplikasi: paket.version, versiNode: process.version },
  };
}
