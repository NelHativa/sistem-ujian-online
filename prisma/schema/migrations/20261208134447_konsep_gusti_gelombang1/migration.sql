-- AlterTable
ALTER TABLE "PaketSoal" ADD COLUMN     "pgkParsial" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "SesiKelas" ADD COLUMN     "nilaiDikunciAt" TIMESTAMPTZ(3),
ADD COLUMN     "nilaiDikunciOleh" TEXT;
