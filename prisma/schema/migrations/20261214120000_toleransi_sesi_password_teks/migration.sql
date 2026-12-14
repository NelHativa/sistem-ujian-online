-- Merge beta.7 (14 Des 2026): password terbaca untuk Data master, serta masuk lebih awal dan toleransi kumpul per sesi (WAKTU-05).

-- AlterTable
ALTER TABLE "Siswa" ADD COLUMN     "passwordTeks" TEXT;

-- AlterTable
ALTER TABLE "Guru" ADD COLUMN     "passwordTeks" TEXT;

-- AlterTable
ALTER TABLE "SesiUjian" ADD COLUMN     "masukAwalMenit" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "toleransiKumpulMenit" INTEGER NOT NULL DEFAULT 3;

-- Sesi yang masih terbuka sebelumnya mengikuti toleransi kumpul global di Pengaturan (default 15 menit).
-- Salin nilai itu agar batas paksa kumpul sesi tersebut tidak berubah setelah migrasi.
UPDATE "SesiUjian"
SET "toleransiKumpulMenit" = COALESCE(
  (SELECT CAST("nilai" AS INTEGER) FROM "Pengaturan" WHERE "kunci" = 'toleransiKumpulMenit' AND "nilai" ~ '^[0-9]+$'),
  15
)
WHERE "ditutupAt" IS NULL;

-- Kunci global ini tidak dipakai lagi.
DELETE FROM "Pengaturan" WHERE "kunci" = 'toleransiKumpulMenit';
