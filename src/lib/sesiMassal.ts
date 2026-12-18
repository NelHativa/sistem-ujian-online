// Jadwal massal (Raka #11): banyak sesi Reguler sekaligus, semua-atau-tidak. Aturan setiap baris SAMA dengan pembuatan satu sesi (sesiAdmin.ts);
// di sini hanya urutan pemeriksaan per baris dan penggabungan hasilnya.
import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { GalatApi } from './galatApi';
import type { prisma } from './db';
import { periksaBentrokJadwal } from './peringatanSesi';
import { validasiPengawas } from './pengawas';
import type { Pengaturan } from './settings';
import { PILIHAN_TX_SESI, bacaIsianReguler, periksaAdaPeserta, periksaPaketKelas, type IsianReguler } from './sesiAdmin';

type Db = Prisma.TransactionClient | typeof prisma;

export const MAKS_BARIS_MASSAL = 50;
/** Kunci advisory transaksi: dua simpan massal bersamaan (mis. klik ganda) diserialkan, sehingga yang kedua melihat hasil yang pertama dan menolaknya sebagai jadwal ganda. */
export const KUNCI_SIMPAN_MASSAL = 7_011_002;
/** 50 sesi dengan ratusan peserta lebih lama dari satu sesi. */
export const PILIHAN_TX_MASSAL = { ...PILIHAN_TX_SESI, timeout: 90_000 } as const;

/** Daftar baris dari body: 1 sampai `MAKS_BARIS_MASSAL` objek. */
export function bacaBarisMassal(input: unknown): Record<string, unknown>[] {
  if (!Array.isArray(input) || !input.length) throw new GalatApi(400, 'Tambahkan minimal satu baris jadwal.');
  if (input.length > MAKS_BARIS_MASSAL) throw new GalatApi(400, `Maksimal ${MAKS_BARIS_MASSAL} baris dalam sekali simpan.`);
  if (input.some((b) => typeof b !== 'object' || b === null || Array.isArray(b))) throw new GalatApi(400, 'Isi permintaan tidak valid.');
  return input;
}

export type HasilBaris = { galat: string | null; peringatan: string[] };

/** Pemeriksaan setiap baris dengan fungsi yang sama dengan pembuatan satu sesi, tanpa menulis apa pun. Baris yang benar mengembalikan isiannya. */
async function periksaBaris(db: Db, mentah: Record<string, unknown>[], pengaturan: Pick<Pengaturan, 'batasTerlambatDefault' | 'toleransiEditMenit'>, now: Date, grupIds: readonly number[]) {
  const hasil: { isian: IsianReguler | null; galat: string | null }[] = [];
  for (const b of mentah) {
    try {
      const isian = bacaIsianReguler(b, pengaturan, now);
      await periksaPaketKelas(db, isian, grupIds);
      periksaAdaPeserta(await db.siswa.count({ where: { status: 'AKTIF', kelasId: { in: isian.kelasIds } } }));
      await validasiPengawas(isian.pengawasIds, db);
      hasil.push({ isian, galat: null });
    } catch (e) {
      if (!(e instanceof GalatApi)) throw e;
      hasil.push({ isian: null, galat: e.pesan });
    }
  }
  return hasil;
}

/** Bentrok (galat jadwal ganda dan peringatan) untuk baris yang isiannya benar; baris lain (null) dilewati. Sejajar dengan `isian`. */
export async function bentrokBaris(db: Db, isian: (IsianReguler | null)[], grupIds: readonly number[]) {
  const indeks = isian.flatMap((x, i) => (x ? [i] : []));
  // Daftar dipadatkan (tanpa baris tidak valid), jadi nomor tabel asli dibawa terpisah untuk pesan bentrok.
  const bentrok = await periksaBentrokJadwal(db, indeks.map((i) => isian[i]!), grupIds, undefined, indeks.map((i) => i + 1));
  return isian.map((_, i): Pick<HasilBaris, 'galat' | 'peringatan'> => {
    const k = indeks.indexOf(i);
    return k === -1 ? { galat: null, peringatan: [] } : bentrok[k];
  });
}

/** Kesalahan dan peringatan per baris (sejajar dengan `mentah`), beserta isian baris yang benar. Tidak menulis apa pun. */
export async function pratinjauMassal(db: Db, mentah: Record<string, unknown>[], pengaturan: Pick<Pengaturan, 'batasTerlambatDefault' | 'toleransiEditMenit'>, now: Date, grupIds: readonly number[]) {
  const baris = await periksaBaris(db, mentah, pengaturan, now, grupIds);
  const isian = baris.map((b) => b.isian);
  const bentrok = await bentrokBaris(db, isian, grupIds);
  const hasil: HasilBaris[] = baris.map((b, i) => ({ galat: b.galat ?? bentrok[i].galat, peringatan: bentrok[i].peringatan }));
  return { hasil, isian };
}

/**
 * Sidik peringatan yang dilihat admin saat memeriksa. Simpan membawa sidik ini, dan server menolak bila peringatan yang dihitung ulang berbeda:
 * "Saya sudah memeriksa" hanya berlaku untuk peringatan yang benar-benar dilihat.
 */
export const sidikPeringatan = (hasil: readonly Pick<HasilBaris, 'peringatan'>[]) => createHash('sha256').update(JSON.stringify(hasil.map((h) => h.peringatan))).digest('hex').slice(0, 24);
