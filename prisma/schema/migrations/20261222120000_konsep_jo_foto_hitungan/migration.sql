-- Saran #3 (Konsep Jo 22 Des 2026): sakelar kumpul foto lembar hitungan per paket.
ALTER TABLE "PaketSoal" ADD COLUMN "fotoHitungan" BOOLEAN NOT NULL DEFAULT false;
-- Paket lama yang sudah punya soal hitungan tetap meminta foto seperti sebelumnya.
UPDATE "PaketSoal" p SET "fotoHitungan" = true WHERE EXISTS (SELECT 1 FROM "Soal" s WHERE s."paketId" = p.id AND s.hitungan = true);
