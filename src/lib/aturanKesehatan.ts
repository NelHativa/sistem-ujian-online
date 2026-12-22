// Aturan halaman kesehatan sistem (Raka #14). Murni (hanya memakai `waktu.ts` dan `satuanWaktu.ts`), aman diuji tanpa database.
import { MENIT_MS } from './satuanWaktu';
import { batasKumpul } from './waktu';

/** Penjadwal menyapu tiap 5 detik; detak yang lebih tua dari ini berarti penjadwal mati atau macet. */
export const BATAS_DETAK_DETIK = 30;
/** Sisa ruang disk di bawah persentase ini ditandai merah. */
export const BATAS_DISK_PERSEN = 10;
/** Sesi yang masih terbuka sekian lama setelah batas kumpulnya dianggap telat ditutup penjadwal. */
const TENGGANG_TUTUP_MS = MENIT_MS;

export const detakMerah = (umurDetik: number | null) => umurDetik === null || umurDetik > BATAS_DETAK_DETIK;
export const diskMerah = (persenSisa: number) => persenSisa < BATAS_DISK_PERSEN;

export type KeadaanSesi = 'BELUM_MULAI' | 'BERLANGSUNG' | 'MENUNGGU_PENJADWAL' | 'TELAT_DITUTUP' | 'DITUTUP';

/** Keadaan sesi untuk ringkasan kesehatan: berlangsung sampai batas kumpul, lalu menunggu penjadwal, lalu telat ditutup. */
export function keadaanSesi(s: { mulai: Date; selesai: Date; toleransiKumpulMenit: number; ditutupAt: Date | null }, now: Date): KeadaanSesi {
  if (s.ditutupAt) return 'DITUTUP';
  if (now < s.mulai) return 'BELUM_MULAI';
  const batas = batasKumpul(s.selesai, s).getTime();
  if (now.getTime() < batas) return 'BERLANGSUNG';
  return now.getTime() - batas > TENGGANG_TUTUP_MS ? 'TELAT_DITUTUP' : 'MENUNGGU_PENJADWAL';
}

export type Pemeriksaan<T> = { ok: true; nilai: T } | { ok: false; pesan: string };

export const PESAN_PERIKSA_GAGAL = 'Pemeriksaan gagal; lihat log server.';

/**
 * Satu pemeriksaan yang gagal menjadi hasil gagal, supaya halaman tetap tampil untuk pemeriksaan lain.
 * Galat lengkap (bisa memuat jalur dan potongan kode) hanya dicatat di log server; klien menerima pesan umum.
 */
export async function periksa<T>(nama: string, fn: () => Promise<T>): Promise<Pemeriksaan<T>> {
  try {
    return { ok: true, nilai: await fn() };
  } catch (e) {
    console.error(`Pemeriksaan kesehatan "${nama}" gagal:`, e);
    return { ok: false, pesan: PESAN_PERIKSA_GAGAL };
  }
}
