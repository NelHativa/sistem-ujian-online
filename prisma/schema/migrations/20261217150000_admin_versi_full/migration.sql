-- Skema admin versi full (Raka, 17 Des 2026): kelas saat ujian (P3-05), periode semester (P3-04), penanda purge tahun ajaran,
-- dan index foreign key (P3-51). Hanya menambah; tidak ada kolom atau tabel yang dihapus.

-- CreateEnum
CREATE TYPE "Semester" AS ENUM ('GANJIL', 'GENAP');

-- Kelas siswa saat ujian (P3-05). Data lama diisi dengan kelas siswa sekarang, yaitu kelas yang dipakai rekap sebelum migrasi ini.
ALTER TABLE "PesertaSesi" ADD COLUMN     "kelasId" INTEGER;

UPDATE "PesertaSesi" AS p
SET "kelasId" = s."kelasId"
FROM "Siswa" AS s
WHERE s."id" = p."siswaId";

ALTER TABLE "PesertaSesi" ALTER COLUMN "kelasId" SET NOT NULL;

-- AlterTable
ALTER TABLE "SesiUjian" ADD COLUMN     "rincianDihapusAt" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "Periode" (
    "id" SERIAL NOT NULL,
    "tahunAjaran" TEXT NOT NULL,
    "semester" "Semester" NOT NULL,
    "mulai" DATE NOT NULL,
    "selesai" DATE NOT NULL,

    CONSTRAINT "Periode_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Periode_tahunAjaran_semester_key" ON "Periode"("tahunAjaran", "semester");

-- Periode awal, sama dengan hitungan Juli–Juni yang dipakai sebelumnya. Bisa diubah Admin Utama di Pengaturan.
INSERT INTO "Periode" ("tahunAjaran", "semester", "mulai", "selesai") VALUES
  ('2026/2027', 'GANJIL', '2026-07-01', '2026-12-31'),
  ('2026/2027', 'GENAP', '2027-01-01', '2027-06-30');

-- CreateIndex
CREATE INDEX "Jawaban_soalId_idx" ON "Jawaban"("soalId");

-- CreateIndex
CREATE INDEX "Kelas_grupId_idx" ON "Kelas"("grupId");

-- CreateIndex
CREATE INDEX "LogAktivitas_waktu_idx" ON "LogAktivitas"("waktu");

-- CreateIndex
CREATE INDEX "Opsi_soalId_idx" ON "Opsi"("soalId");

-- CreateIndex
CREATE INDEX "PaketSoal_guruId_idx" ON "PaketSoal"("guruId");

-- CreateIndex
CREATE INDEX "PaketSoal_mapelId_idx" ON "PaketSoal"("mapelId");

-- CreateIndex
CREATE INDEX "PengawasSesi_guruId_idx" ON "PengawasSesi"("guruId");

-- CreateIndex
CREATE INDEX "Penugasan_kelasId_idx" ON "Penugasan"("kelasId");

-- CreateIndex
CREATE INDEX "Penugasan_mapelId_idx" ON "Penugasan"("mapelId");

-- CreateIndex
CREATE INDEX "PesertaSesi_siswaId_idx" ON "PesertaSesi"("siswaId");

-- CreateIndex
CREATE INDEX "PesertaSesi_kelasId_idx" ON "PesertaSesi"("kelasId");

-- CreateIndex
CREATE INDEX "SesiKelas_kelasId_idx" ON "SesiKelas"("kelasId");

-- CreateIndex
CREATE INDEX "SesiUjian_paketId_idx" ON "SesiUjian"("paketId");

-- CreateIndex
CREATE INDEX "SesiUjian_sesiIndukId_idx" ON "SesiUjian"("sesiIndukId");

-- CreateIndex
CREATE INDEX "Siswa_kelasId_idx" ON "Siswa"("kelasId");

-- CreateIndex
CREATE INDEX "Soal_paketId_idx" ON "Soal"("paketId");

-- AddForeignKey
ALTER TABLE "PesertaSesi" ADD CONSTRAINT "PesertaSesi_kelasId_fkey" FOREIGN KEY ("kelasId") REFERENCES "Kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

