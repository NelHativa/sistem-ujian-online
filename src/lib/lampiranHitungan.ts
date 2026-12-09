// Lampiran foto/PDF lembar hitungan untuk halaman staf (koreksi, log). Aturan unggah di unggahFoto.ts (Jo #2),
// file disajikan lewat /api/lampiran/[id] beserta hak aksesnya.
import { prisma } from './db';

/** Data lampiran yang dikirim ke komponen (tanpa nama file di penyimpanan). */
export type LampiranTampil = { id: number; namaAsli: string; mime: string; ukuran: number; createdAt: string };

export function keTampil(l: { id: number; namaAsli: string; mime: string; ukuran: number; createdAt: Date }): LampiranTampil {
  return { id: l.id, namaAsli: l.namaAsli, mime: l.mime, ukuran: l.ukuran, createdAt: l.createdAt.toISOString() };
}

/** Lampiran beberapa peserta sekaligus, urut waktu unggah: Map pesertaId → daftar. */
export async function lampiranPeserta(pesertaIds: number[]) {
  const baris = await prisma.lampiranHitungan.findMany({ where: { pesertaId: { in: pesertaIds } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
  const peta = new Map<number, LampiranTampil[]>();
  for (const l of baris) peta.set(l.pesertaId, [...(peta.get(l.pesertaId) ?? []), keTampil(l)]);
  return peta;
}

/** Jumlah lampiran per peserta: Map pesertaId → jumlah (peserta tanpa lampiran tidak ada di Map). */
export async function jumlahLampiran(pesertaIds: number[]) {
  const g = await prisma.lampiranHitungan.groupBy({ by: ['pesertaId'], where: { pesertaId: { in: pesertaIds } }, _count: { _all: true } });
  return new Map(g.map((x) => [x.pesertaId, x._count._all]));
}
