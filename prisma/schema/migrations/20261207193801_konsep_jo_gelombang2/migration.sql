-- AlterTable
ALTER TABLE "PaketSoal" ADD COLUMN     "acakOpsi" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "acakSoal" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "PesertaSesi" ADD COLUMN     "percobaanToken" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "terkunciSampai" TIMESTAMPTZ(3),
ADD COLUMN     "tokenTerkunciSampai" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "SesiUjian" ADD COLUMN     "durasiUnggahMenit" INTEGER;

-- CreateTable
CREATE TABLE "LampiranHitungan" (
    "id" SERIAL NOT NULL,
    "pesertaId" INTEGER NOT NULL,
    "namaFile" TEXT NOT NULL,
    "namaAsli" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LampiranHitungan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LampiranHitungan_namaFile_key" ON "LampiranHitungan"("namaFile");

-- CreateIndex
CREATE INDEX "LampiranHitungan_pesertaId_idx" ON "LampiranHitungan"("pesertaId");

-- AddForeignKey
ALTER TABLE "LampiranHitungan" ADD CONSTRAINT "LampiranHitungan_pesertaId_fkey" FOREIGN KEY ("pesertaId") REFERENCES "PesertaSesi"("id") ON DELETE CASCADE ON UPDATE CASCADE;
