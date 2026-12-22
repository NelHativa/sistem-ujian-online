import { randomInt } from 'crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from './db';
import { JAM_MS } from './satuanWaktu';

type Db = Prisma.TransactionClient | typeof prisma;

const JARAK_JENDELA_MS = JAM_MS;

/** P3-32: sesi yang waktunya beririsan dengan [mulai, selesai] diperlebar 60 menit di kedua sisi. Token harus unik di antara sesi-sesi ini (SESI-03). */
function sesiBeririsan(mulai: Date, selesai: Date, kecualiSesiId?: number): Prisma.SesiUjianWhereInput {
  return {
    mulai: { lt: new Date(selesai.getTime() + JARAK_JENDELA_MS) },
    selesai: { gt: new Date(mulai.getTime() - JARAK_JENDELA_MS) },
    ...(kecualiSesiId ? { id: { not: kecualiSesiId } } : {}),
  };
}

/** SESI-03: token 6 digit, unik di antara sesi yang waktunya beririsan. Di dalam transaksi, berikan `db` supaya sesi yang baru dibuat di transaksi itu ikut terlihat. */
export async function tokenUnik(mulai: Date, selesai: Date, kecualiSesiId?: number, db: Db = prisma) {
  const bentrok = await db.sesiUjian.findMany({ where: sesiBeririsan(mulai, selesai, kecualiSesiId), select: { token: true } });
  const terpakai = new Set(bentrok.map((b) => b.token));
  for (let i = 0; i < 50; i++) {
    const t = String(randomInt(0, 1_000_000)).padStart(6, '0');
    if (!terpakai.has(t)) return t;
  }
  throw new Error('Gagal membuat token unik');
}

export async function tokenDipakaiSesiLain(token: string, mulai: Date, selesai: Date, sesiId: number, db: Db = prisma) {
  return (await db.sesiUjian.count({ where: { token, ...sesiBeririsan(mulai, selesai, sesiId) } })) > 0;
}
