-- Raka #17 (P3-44): isi ringkasan Pantau untuk data lama. Hanya mengisi PesertaSesi.jumlahDijawab, aktivitasKode, dan aktivitasWaktu
-- (ada sejak migrasi awal, belum pernah diisi); tidak ada kolom lain yang diubah. Sesudah ini kolom dipelihara aplikasi
-- (route jawaban, catatLog/tulisLog, kumpulkanPeserta).

-- Jumlah soal terjawab: aturan sama dengan sudahDijawab() di src/lib/penilaian.ts dan SQL_SUDAH_DIJAWAB di src/lib/ringkasanPantau.ts
-- (spasi yang dibuang sama dengan String.prototype.trim()).
UPDATE "PesertaSesi" p
SET "jumlahDijawab" = h.jumlah
FROM (
  SELECT j."pesertaId", count(*)::int AS jumlah
  FROM "Jawaban" j
  JOIN "Soal" s ON s.id = j."soalId"
  WHERE CASE s.tipe
    WHEN 'PGK' THEN CASE WHEN jsonb_typeof(j.isi) = 'array' THEN jsonb_array_length(j.isi) > 0 ELSE false END
    WHEN 'ESAI' THEN CASE WHEN jsonb_typeof(j.isi) = 'string'
      THEN btrim(j.isi #>> '{}', U&' \0009\000A\000B\000C\000D\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> ''
      ELSE false END
    ELSE jsonb_typeof(j.isi) = 'number' END
  GROUP BY j."pesertaId"
) h
WHERE p.id = h."pesertaId" AND p."jumlahDijawab" IS DISTINCT FROM h.jumlah;

-- Aktivitas terakhir: log terakhir (id terbesar) milik peserta di sesinya, sama dengan yang dulu dicari Pantau dari LogAktivitas.
UPDATE "PesertaSesi" p
SET "aktivitasKode" = l.kode, "aktivitasWaktu" = l.waktu
FROM (
  SELECT DISTINCT ON (g."pesertaId") g."pesertaId", g.kode, g.waktu
  FROM "LogAktivitas" g
  JOIN "PesertaSesi" ps ON ps.id = g."pesertaId" AND ps."sesiId" = g."sesiId"
  ORDER BY g."pesertaId", g.id DESC
) l
WHERE p.id = l."pesertaId";
