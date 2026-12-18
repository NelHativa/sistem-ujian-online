import type { Admin, PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';
import { prisma } from './db';

// Prisma `equals` + `mode: 'insensitive'` menjadi ILIKE tanpa meng-escape %, _, dan \, jadi username berfungsi sebagai pola
// (`admin.u%` cocok dengan `admin.utama`). Semua pencocokan username admin (login, keunikan, setup) lewat modul ini: kesamaan sungguhan
// `lower(a) = lower(b)` dengan parameter terikat.

export const MAKS_PANJANG_ID_MASUK = 100;

/** PostgreSQL menolak byte NUL di teks, dan teks sangat panjang tidak mungkin username. Keduanya diperlakukan sebagai akun tidak ditemukan. */
export const idMasukBisaDicari = (teks: string) => teks.length <= MAKS_PANJANG_ID_MASUK && !teks.includes('\0');

/**
 * Id masuk yang aman dicari, dicatat di log, dan dipakai sebagai kunci batas percobaan. Id yang mengandung NUL atau terlalu panjang diganti
 * penanda berisi sidik jarinya, jadi tiap id aneh yang berbeda punya hitungan percobaan sendiri seperti akun tak dikenal lainnya.
 */
export function idMasukAman(mentah: string): string {
  if (idMasukBisaDicari(mentah)) return mentah;
  return `(id tidak valid ${createHash('sha256').update(mentah).digest('hex').slice(0, 12)})`;
}

type Klien = Pick<PrismaClient, '$queryRaw'>;

/** Id semua akun admin yang username-nya sama tanpa membedakan huruf besar/kecil. */
async function idSama(klien: Klien, username: string): Promise<number[]> {
  if (!idMasukBisaDicari(username)) return [];
  const baris = await klien.$queryRaw<{ id: number }[]>`SELECT id FROM "Admin" WHERE lower(username) = lower(${username})`;
  return baris.map((b) => b.id);
}

/** Untuk keunikan: sudah ada admin dengan username ini, beda huruf pun dihitung sama. */
export async function adaUsernameAdminSama(klien: Klien, username: string): Promise<boolean> {
  return (await idSama(klien, username)).length > 0;
}

/**
 * Untuk login: username persis sama didahulukan (akun lama berhuruf besar tetap bisa masuk). Bila tidak ada yang persis, hanya satu
 * kecocokan tanpa beda huruf yang diterima; dua akun yang hanya beda huruf dianggap tidak ditemukan, supaya tidak pernah tertukar.
 */
export async function cariAdminUntukLogin(username: string): Promise<Admin | null> {
  if (!idMasukBisaDicari(username)) return null;
  const persis = await prisma.admin.findUnique({ where: { username } });
  if (persis) return persis;
  const ids = await idSama(prisma, username);
  return ids.length === 1 ? prisma.admin.findUnique({ where: { id: ids[0] } }) : null;
}
