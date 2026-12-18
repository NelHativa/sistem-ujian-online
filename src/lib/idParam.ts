/**
 * P3-15: validasi id dari parameter URL sebelum diteruskan ke Prisma.
 * Modul murni (tanpa alias `@/` dan tanpa prisma) supaya bisa dites langsung oleh vitest.
 */

import { GalatApi } from './galatApi';

/** Batas atas kolom `Int` PostgreSQL (int4). Id di atas ini membuat Prisma melempar galat, bukan "tidak ditemukan". */
export const ID_MAKS = 2_147_483_647;

/**
 * Benar bila `n` bisa dipakai sebagai id baris: bilangan bulat positif yang muat di kolom `Int`.
 * `Number('abc')` (NaN), `Number('1.5')`, `0`, angka negatif, dan angka raksasa ditolak,
 * sehingga route menjawab 404 alih-alih galat 500 dari Prisma (P3-15).
 */
export function idSah(n: number): boolean {
  return Number.isSafeInteger(n) && n > 0 && n <= ID_MAKS;
}

/** Id dari parameter URL untuk route dan penjaga akses: hanya angka desimal yang sah, selain itu 404 (P3-15). Halaman memakai `idSah()` lalu `notFound()`. */
export function idDariUrl(teks: string, pesan = 'Data tidak ditemukan.'): number {
  const n = /^\d+$/.test(teks) ? Number(teks) : 0;
  if (!idSah(n)) throw new GalatApi(404, pesan);
  return n;
}
