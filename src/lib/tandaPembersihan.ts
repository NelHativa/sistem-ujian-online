// Penanda hasil pembersihan untuk tampilan (P3-08): log PEMBERSIHAN_DATA per sesi yang ditulis pembersihan.ts di transaksi yang sama dengan penghapusannya.
// Dengan penanda ini lini masa, Excel, dan koreksi menampilkan keterangan hanya bila data memang sudah dihapus, termasuk bila kunci nilainya kemudian dibuka.
import { prisma } from './db';
import { objekJson } from './kolomJson';

/** Sesi (dari `sesiIds`) yang foto hitungannya sudah dihapus pembersihan. */
export async function sesiFotoDihapus(sesiIds: readonly number[]): Promise<Set<number>> {
  if (!sesiIds.length) return new Set();
  const log = await prisma.logAktivitas.findMany({
    where: { kode: 'PEMBERSIHAN_DATA', sesiId: { in: [...sesiIds] }, data: { path: ['jenis'], equals: 'FOTO_HITUNGAN' } },
    select: { sesiId: true },
    distinct: ['sesiId'],
  });
  return new Set(log.map((l) => l.sesiId!));
}

export const kunciLogDihapus = (p: { sesiId: number; kelasId: number }) => `${p.sesiId}:${p.kelasId}`;

/** Pasangan sesi dan kelas (kunciLogDihapus) yang log siswanya sudah dihapus retensi 7 hari. */
export async function kelasLogDihapus(peserta: readonly { sesiId: number; kelasId: number }[]): Promise<Set<string>> {
  const sesiIds = [...new Set(peserta.map((p) => p.sesiId))];
  if (!sesiIds.length) return new Set();
  const log = await prisma.logAktivitas.findMany({
    where: { kode: 'PEMBERSIHAN_DATA', sesiId: { in: sesiIds }, data: { path: ['jenis'], equals: 'LOG_SISWA' } },
    select: { sesiId: true, data: true },
  });
  return new Set(log.map((l) => kunciLogDihapus({ sesiId: l.sesiId!, kelasId: Number(objekJson(l.data).kelasId) })));
}
