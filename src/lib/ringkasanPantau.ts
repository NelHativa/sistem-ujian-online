// Ringkasan per peserta untuk dashboard Pantau (Raka #17, P3-44): Pantau membaca kolom ini, bukan tabel Jawaban dan LogAktivitas.
import { Prisma } from '@prisma/client';
import { prisma } from './db';

/** Karakter yang dibuang `String.prototype.trim()` di JavaScript, supaya esai berisi spasi saja dihitung sama dengan `sudahDijawab()`. */
const SPASI_JS = ' \t\n\v\f\r                 　﻿';

/**
 * Aturan `sudahDijawab()` (penilaian.ts) dalam SQL, untuk baris `j` (Jawaban) dan `s` (Soal). Dijaga test yang membandingkan keduanya,
 * dan disalin apa adanya di migrasi 20261217160000_isi_ringkasan_pantau. CASE di dalam dipakai karena urutan AND di SQL tidak dijamin,
 * sedangkan jsonb_array_length() gagal untuk isi yang bukan array.
 */
const SQL_SUDAH_DIJAWAB = Prisma.sql`CASE s.tipe
  WHEN 'PGK' THEN CASE WHEN jsonb_typeof(j.isi) = 'array' THEN jsonb_array_length(j.isi) > 0 ELSE false END
  WHEN 'ESAI' THEN CASE WHEN jsonb_typeof(j.isi) = 'string' THEN btrim(j.isi #>> '{}', ${SPASI_JS}) <> '' ELSE false END
  ELSE jsonb_typeof(j.isi) = 'number' END`;

/**
 * Mengunci baris peserta di awal transaksi simpan jawaban. Tanpa ini, dua permintaan bersamaan masing-masing menghitung ulang dari
 * snapshot yang belum melihat jawaban pihak lain, dan hitungan terakhir yang tersimpan bisa basi.
 * Urutan kunci: PesertaSesi saja; route jawaban tidak mengunci SesiUjian sesudahnya (tutupSesi mengunci SesiUjian → PesertaSesi).
 */
export function kunciPeserta(db: typeof prisma, pesertaId: number) {
  return db.$queryRaw`SELECT id FROM "PesertaSesi" WHERE id = ${pesertaId} FOR UPDATE`;
}

/** Satu pernyataan: tanda online (`lastSeen`) dan jumlah soal terjawab, dihitung ulang dari tabel Jawaban di transaksi yang sama. */
export function perbaruiSetelahJawab(db: typeof prisma, pesertaId: number, now: Date) {
  return db.$executeRaw`UPDATE "PesertaSesi" SET "lastSeen" = ${now},
    "jumlahDijawab" = (SELECT count(*)::int FROM "Jawaban" j JOIN "Soal" s ON s.id = j."soalId" WHERE j."pesertaId" = ${pesertaId} AND ${SQL_SUDAH_DIJAWAB})
    WHERE id = ${pesertaId}`;
}
