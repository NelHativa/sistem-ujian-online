import type { Prisma } from '@prisma/client';
import { existsSync } from 'fs';
import path from 'path';
import { masalahIsiSoal } from './aturanSoal';
import { prisma } from './db';
import { daftarTeks } from './kolomJson';
import { FOLDER_UNGGAHAN } from './unggahan';

export type SoalValidasi = {
  nomor: number;
  tipe: string;
  teks: string;
  gambar: Prisma.JsonValue;
  bobot: number;
  opsi: { teks: string; benar: boolean }[];
};

/** SOAL-08: validasi kelengkapan sebelum finalisasi. Aturan isi per soal ada di masalahIsiSoal() (dipakai juga impor Excel). */
export function validasiPaket(soal: SoalValidasi[]) {
  const masalah: string[] = [];
  if (soal.length === 0) masalah.push('Paket belum berisi soal.');
  for (const s of soal) {
    const n = `Soal ${s.nomor}`;
    for (const m of masalahIsiSoal(s)) masalah.push(`${n}: ${m}`);
    for (const g of daftarTeks(s.gambar)) {
      if (!existsSync(path.join(FOLDER_UNGGAHAN, g))) masalah.push(`${n}: gambar "${g}" tidak ditemukan, unggah ulang.`);
    }
  }
  const perTipe: Record<string, number> = { PG: 0, PGK: 0, BS: 0, ESAI: 0 };
  for (const s of soal) perTipe[s.tipe] = (perTipe[s.tipe] ?? 0) + 1;
  return { masalah, perTipe, totalBobot: soal.reduce((a, s) => a + s.bobot, 0), jumlah: soal.length };
}

/** SOAL-09: paket terkunci setelah sesi pertama yang memakainya dimulai. */
export async function paketTerkunci(paketId: number) {
  const n = await prisma.sesiUjian.count({ where: { paketId, mulai: { lte: new Date() } } });
  return n > 0;
}

export async function paketMilikGuru(paketId: number, guruId: number) {
  const p = await prisma.paketSoal.findUnique({ where: { id: paketId } });
  return p && p.guruId === guruId ? p : null;
}

/**
 * P3-49: kunci baris paket sampai transaksi selesai, supaya tambah, hapus, dan impor soal
 * pada paket yang sama berjalan bergiliran dan nomor soal tidak kembar atau lompat.
 */
export async function kunciBarisPaket(tx: Prisma.TransactionClient, paketId: number): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "PaketSoal" WHERE id = ${paketId} FOR UPDATE`;
}
