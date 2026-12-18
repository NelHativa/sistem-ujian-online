// Periode semester yang diatur Admin Utama (P3-04). Aturan murninya di aturanPeriode.ts.
import { Prisma, type Periode as BarisPeriode } from '@prisma/client';
import { labelPeriode, periodeBertumpuk, periodeTercakup, periodeUntuk, type DataPeriode, type Periode, type PeriodeTersimpan } from './aturanPeriode';
import { prisma } from './db';
import { tanggalPendek } from './format';
import { GalatApi } from './galatApi';

export { periodeSesi, periodeUntuk } from './aturanPeriode';

/** Kolom DATE dibaca Prisma sebagai tengah malam UTC, jadi tanggal kalendernya diambil dari bagian tanggal ISO. */
const isoTanggal = (d: Date) => d.toISOString().slice(0, 10);
const keKolom = (p: DataPeriode) => ({ tahunAjaran: p.tahunAjaran, semester: p.semester, mulai: new Date(p.mulai), selesai: new Date(p.selesai) });

const dariBaris = (p: BarisPeriode): PeriodeTersimpan => ({ ...p, mulai: isoTanggal(p.mulai), selesai: isoTanggal(p.selesai) });

/** Semua periode yang diatur admin, urut tanggal mulai. */
export async function daftarPeriode(db: Pick<typeof prisma, 'periode'> = prisma): Promise<PeriodeTersimpan[]> {
  return (await db.periode.findMany({ orderBy: { mulai: 'asc' } })).map(dariBaris);
}

export async function periodeSekarang(now = new Date()): Promise<Periode> {
  return periodeUntuk(now, await daftarPeriode());
}

/** Jam mulai sesi Reguler yang tidak tercakup periode mana pun (memakai hitungan cadangan), terlama dulu. Susulan mengikuti periode induknya. */
export async function sesiDiLuarPeriode(daftar: readonly PeriodeTersimpan[]): Promise<Date[]> {
  const sesi = await prisma.sesiUjian.findMany({ where: { tipe: 'REGULER' }, select: { mulai: true }, orderBy: { mulai: 'asc' } });
  return sesi.map((s) => s.mulai).filter((mulai) => !periodeTercakup(mulai, daftar));
}

/**
 * Menambah periode, atau mengubahnya bila `id` diisi. Mengembalikan baris baru dan isi lamanya (untuk log).
 * Tabel dikunci dari penulis lain selama transaksi, supaya dua penyimpanan bersamaan tidak menghasilkan rentang yang tumpang tindih.
 */
export async function simpanPeriode(data: DataPeriode, id?: number) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`LOCK TABLE "Periode" IN SHARE ROW EXCLUSIVE MODE`;
    const semua = await daftarPeriode(tx);
    const lama = semua.find((p) => p.id === id) ?? null;
    if (id !== undefined && !lama) throw new GalatApi(404, 'Periode tidak ditemukan.');
    for (const p of semua) {
      if (p.id === id) continue;
      if (p.tahunAjaran === data.tahunAjaran && p.semester === data.semester) throw new GalatApi(409, `Periode ${labelPeriode(p)} sudah ada.`);
      if (periodeBertumpuk(p, data)) throw new GalatApi(409, `Tanggalnya tumpang tindih dengan periode ${labelPeriode(p)} (${tanggalPendek(p.mulai)} s.d. ${tanggalPendek(p.selesai)}).`);
    }
    const baris = id === undefined ? await tx.periode.create({ data: keKolom(data) }) : await tx.periode.update({ where: { id }, data: keKolom(data) });
    return { id: baris.id, lama };
  });
}

/** Mengembalikan periode yang dihapus, atau null bila sudah tidak ada. */
export async function hapusPeriode(id: number): Promise<PeriodeTersimpan | null> {
  try {
    return dariBaris(await prisma.periode.delete({ where: { id } }));
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') return null;
    throw e;
  }
}
