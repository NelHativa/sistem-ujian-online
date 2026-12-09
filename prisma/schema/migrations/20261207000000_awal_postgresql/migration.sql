-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "StatusSiswa" AS ENUM ('AKTIF', 'PINDAH', 'KELUAR', 'LULUS');

-- CreateEnum
CREATE TYPE "PeranAdmin" AS ENUM ('UTAMA', 'GRUP');

-- CreateEnum
CREATE TYPE "TipeAkun" AS ENUM ('SISWA', 'GURU', 'ADMIN');

-- CreateEnum
CREATE TYPE "TipeAktor" AS ENUM ('SISWA', 'GURU', 'ADMIN', 'SISTEM', 'ANONIM');

-- CreateEnum
CREATE TYPE "StatusPaket" AS ENUM ('DRAF', 'FINAL');

-- CreateEnum
CREATE TYPE "TipeSoal" AS ENUM ('PG', 'PGK', 'BS', 'ESAI');

-- CreateEnum
CREATE TYPE "TipeSesi" AS ENUM ('REGULER', 'SUSULAN');

-- CreateEnum
CREATE TYPE "Kehadiran" AS ENUM ('BELUM', 'HADIR', 'TERLAMBAT', 'TIDAK_HADIR');

-- CreateEnum
CREATE TYPE "CaraKumpul" AS ENUM ('MANUAL', 'OTOMATIS', 'PAKSA_ADMIN');

-- CreateEnum
CREATE TYPE "StatusBeritaAcara" AS ENUM ('DRAF', 'FINAL');

-- CreateTable
CREATE TABLE "Siswa" (
    "id" SERIAL NOT NULL,
    "nis" TEXT NOT NULL,
    "nisn" TEXT,
    "nama" TEXT NOT NULL,
    "tglLahir" TEXT NOT NULL,
    "jk" TEXT NOT NULL,
    "noUrut" INTEGER NOT NULL,
    "kelasId" INTEGER NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "status" "StatusSiswa" NOT NULL DEFAULT 'AKTIF',
    "harusGantiPassword" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Siswa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Guru" (
    "id" SERIAL NOT NULL,
    "nomorInduk" TEXT NOT NULL,
    "jenisNomor" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "tglLahir" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "harusGantiPassword" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Guru_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Admin" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "peran" "PeranAdmin" NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "harusGantiPassword" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Admin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminGrup" (
    "adminId" INTEGER NOT NULL,
    "grupId" INTEGER NOT NULL,

    CONSTRAINT "AdminGrup_pkey" PRIMARY KEY ("adminId","grupId")
);

-- CreateTable
CREATE TABLE "SesiLogin" (
    "id" TEXT NOT NULL,
    "akunTipe" "TipeAkun" NOT NULL,
    "akunId" INTEGER NOT NULL,
    "perangkat" TEXT,
    "ip" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeen" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aktif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "SesiLogin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Captcha" (
    "id" TEXT NOT NULL,
    "jawaban" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Captcha_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PercobaanLogin" (
    "id" SERIAL NOT NULL,
    "kunci" TEXT NOT NULL,
    "berhasil" BOOLEAN NOT NULL,
    "waktu" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PercobaanLogin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LogAktivitas" (
    "id" SERIAL NOT NULL,
    "aktorTipe" "TipeAktor" NOT NULL,
    "aktorId" TEXT,
    "pesertaId" INTEGER,
    "sesiId" INTEGER,
    "kode" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "waktu" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" TEXT,
    "perangkat" TEXT,

    CONSTRAINT "LogAktivitas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pengaturan" (
    "kunci" TEXT NOT NULL,
    "nilai" TEXT NOT NULL,

    CONSTRAINT "Pengaturan_pkey" PRIMARY KEY ("kunci")
);

-- CreateTable
CREATE TABLE "GrupKelas" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,

    CONSTRAINT "GrupKelas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Kelas" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "tingkat" TEXT NOT NULL,
    "jurusan" TEXT NOT NULL,
    "nomor" INTEGER NOT NULL,
    "grupId" INTEGER NOT NULL,

    CONSTRAINT "Kelas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mapel" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,

    CONSTRAINT "Mapel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Penugasan" (
    "id" SERIAL NOT NULL,
    "guruId" INTEGER NOT NULL,
    "mapelId" INTEGER NOT NULL,
    "kelasId" INTEGER NOT NULL,

    CONSTRAINT "Penugasan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StatusLayanan" (
    "nama" TEXT NOT NULL,
    "terakhir" TIMESTAMPTZ(3) NOT NULL,
    "info" JSONB,

    CONSTRAINT "StatusLayanan_pkey" PRIMARY KEY ("nama")
);

-- CreateTable
CREATE TABLE "PaketSoal" (
    "id" SERIAL NOT NULL,
    "judul" TEXT NOT NULL,
    "mapelId" INTEGER NOT NULL,
    "tingkat" TEXT NOT NULL,
    "jenisUjian" TEXT NOT NULL,
    "guruId" INTEGER NOT NULL,
    "status" "StatusPaket" NOT NULL DEFAULT 'DRAF',
    "finalAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaketSoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Soal" (
    "id" SERIAL NOT NULL,
    "paketId" INTEGER NOT NULL,
    "nomor" INTEGER NOT NULL,
    "tipe" "TipeSoal" NOT NULL,
    "teks" TEXT NOT NULL,
    "gambar" JSONB NOT NULL DEFAULT '[]',
    "bobot" INTEGER NOT NULL DEFAULT 1,
    "hitungan" BOOLEAN NOT NULL DEFAULT false,
    "pedoman" TEXT,

    CONSTRAINT "Soal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Opsi" (
    "id" SERIAL NOT NULL,
    "soalId" INTEGER NOT NULL,
    "teks" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL,
    "benar" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Opsi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SesiUjian" (
    "id" SERIAL NOT NULL,
    "paketId" INTEGER NOT NULL,
    "tipe" "TipeSesi" NOT NULL DEFAULT 'REGULER',
    "mulai" TIMESTAMPTZ(3) NOT NULL,
    "selesai" TIMESTAMPTZ(3) NOT NULL,
    "batasTerlambatMenit" INTEGER NOT NULL DEFAULT 10,
    "token" TEXT NOT NULL,
    "ruang" TEXT,
    "ditutupAt" TIMESTAMPTZ(3),
    "sesiIndukId" INTEGER,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SesiUjian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SesiKelas" (
    "sesiId" INTEGER NOT NULL,
    "kelasId" INTEGER NOT NULL,

    CONSTRAINT "SesiKelas_pkey" PRIMARY KEY ("sesiId","kelasId")
);

-- CreateTable
CREATE TABLE "PengawasSesi" (
    "sesiId" INTEGER NOT NULL,
    "guruId" INTEGER NOT NULL,

    CONSTRAINT "PengawasSesi_pkey" PRIMARY KEY ("sesiId","guruId")
);

-- CreateTable
CREATE TABLE "BeritaAcara" (
    "id" SERIAL NOT NULL,
    "sesiId" INTEGER NOT NULL,
    "ruang" TEXT NOT NULL DEFAULT '',
    "catatan" TEXT NOT NULL DEFAULT '',
    "rekap" JSONB NOT NULL DEFAULT '{}',
    "status" "StatusBeritaAcara" NOT NULL DEFAULT 'DRAF',
    "diisiOlehId" INTEGER,
    "finalAt" TIMESTAMPTZ(3),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "BeritaAcara_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PesertaSesi" (
    "id" SERIAL NOT NULL,
    "sesiId" INTEGER NOT NULL,
    "siswaId" INTEGER NOT NULL,
    "kehadiran" "Kehadiran" NOT NULL DEFAULT 'BELUM',
    "jamMasuk" TIMESTAMPTZ(3),
    "jamKumpul" TIMESTAMPTZ(3),
    "caraKumpul" "CaraKumpul",
    "seed" INTEGER NOT NULL,
    "pelanggaran" INTEGER NOT NULL DEFAULT 0,
    "durasiKeluarDetik" INTEGER NOT NULL DEFAULT 0,
    "sirine" BOOLEAN NOT NULL DEFAULT false,
    "sedangKeluarSejak" TIMESTAMPTZ(3),
    "tokenLoginId" TEXT,
    "lastSeen" TIMESTAMPTZ(3),
    "perangkat" TEXT,
    "tambahanMenit" INTEGER NOT NULL DEFAULT 0,
    "jumlahDijawab" INTEGER NOT NULL DEFAULT 0,
    "aktivitasKode" TEXT,
    "aktivitasWaktu" TIMESTAMPTZ(3),

    CONSTRAINT "PesertaSesi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Jawaban" (
    "id" SERIAL NOT NULL,
    "pesertaId" INTEGER NOT NULL,
    "soalId" INTEGER NOT NULL,
    "isi" JSONB NOT NULL,
    "ragu" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Jawaban_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Nilai" (
    "id" SERIAL NOT NULL,
    "pesertaId" INTEGER NOT NULL,
    "poinEsai" JSONB NOT NULL DEFAULT '{}',
    "nilaiAkhir" INTEGER,
    "catatan" TEXT,
    "diisiOleh" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Nilai_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Siswa_nis_key" ON "Siswa"("nis");

-- CreateIndex
CREATE UNIQUE INDEX "Siswa_nisn_key" ON "Siswa"("nisn");

-- CreateIndex
CREATE UNIQUE INDEX "Guru_nomorInduk_key" ON "Guru"("nomorInduk");

-- CreateIndex
CREATE UNIQUE INDEX "Admin_username_key" ON "Admin"("username");

-- CreateIndex
CREATE INDEX "SesiLogin_akunTipe_akunId_aktif_idx" ON "SesiLogin"("akunTipe", "akunId", "aktif");

-- CreateIndex
CREATE INDEX "PercobaanLogin_kunci_waktu_idx" ON "PercobaanLogin"("kunci", "waktu");

-- CreateIndex
CREATE INDEX "LogAktivitas_pesertaId_idx" ON "LogAktivitas"("pesertaId");

-- CreateIndex
CREATE INDEX "LogAktivitas_sesiId_idx" ON "LogAktivitas"("sesiId");

-- CreateIndex
CREATE INDEX "LogAktivitas_sesiId_pesertaId_id_idx" ON "LogAktivitas"("sesiId", "pesertaId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "GrupKelas_nama_key" ON "GrupKelas"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "Kelas_nama_key" ON "Kelas"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "Mapel_nama_key" ON "Mapel"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "Penugasan_guruId_mapelId_kelasId_key" ON "Penugasan"("guruId", "mapelId", "kelasId");

-- CreateIndex
CREATE INDEX "SesiUjian_ditutupAt_idx" ON "SesiUjian"("ditutupAt");

-- CreateIndex
CREATE UNIQUE INDEX "BeritaAcara_sesiId_key" ON "BeritaAcara"("sesiId");

-- CreateIndex
CREATE INDEX "PesertaSesi_sesiId_jamKumpul_idx" ON "PesertaSesi"("sesiId", "jamKumpul");

-- CreateIndex
CREATE UNIQUE INDEX "PesertaSesi_sesiId_siswaId_key" ON "PesertaSesi"("sesiId", "siswaId");

-- CreateIndex
CREATE UNIQUE INDEX "Jawaban_pesertaId_soalId_key" ON "Jawaban"("pesertaId", "soalId");

-- CreateIndex
CREATE UNIQUE INDEX "Nilai_pesertaId_key" ON "Nilai"("pesertaId");

-- AddForeignKey
ALTER TABLE "Siswa" ADD CONSTRAINT "Siswa_kelasId_fkey" FOREIGN KEY ("kelasId") REFERENCES "Kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminGrup" ADD CONSTRAINT "AdminGrup_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminGrup" ADD CONSTRAINT "AdminGrup_grupId_fkey" FOREIGN KEY ("grupId") REFERENCES "GrupKelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kelas" ADD CONSTRAINT "Kelas_grupId_fkey" FOREIGN KEY ("grupId") REFERENCES "GrupKelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Penugasan" ADD CONSTRAINT "Penugasan_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "Guru"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Penugasan" ADD CONSTRAINT "Penugasan_mapelId_fkey" FOREIGN KEY ("mapelId") REFERENCES "Mapel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Penugasan" ADD CONSTRAINT "Penugasan_kelasId_fkey" FOREIGN KEY ("kelasId") REFERENCES "Kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaketSoal" ADD CONSTRAINT "PaketSoal_mapelId_fkey" FOREIGN KEY ("mapelId") REFERENCES "Mapel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaketSoal" ADD CONSTRAINT "PaketSoal_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "Guru"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Soal" ADD CONSTRAINT "Soal_paketId_fkey" FOREIGN KEY ("paketId") REFERENCES "PaketSoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Opsi" ADD CONSTRAINT "Opsi_soalId_fkey" FOREIGN KEY ("soalId") REFERENCES "Soal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SesiUjian" ADD CONSTRAINT "SesiUjian_paketId_fkey" FOREIGN KEY ("paketId") REFERENCES "PaketSoal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SesiKelas" ADD CONSTRAINT "SesiKelas_sesiId_fkey" FOREIGN KEY ("sesiId") REFERENCES "SesiUjian"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SesiKelas" ADD CONSTRAINT "SesiKelas_kelasId_fkey" FOREIGN KEY ("kelasId") REFERENCES "Kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengawasSesi" ADD CONSTRAINT "PengawasSesi_sesiId_fkey" FOREIGN KEY ("sesiId") REFERENCES "SesiUjian"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengawasSesi" ADD CONSTRAINT "PengawasSesi_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "Guru"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BeritaAcara" ADD CONSTRAINT "BeritaAcara_sesiId_fkey" FOREIGN KEY ("sesiId") REFERENCES "SesiUjian"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PesertaSesi" ADD CONSTRAINT "PesertaSesi_sesiId_fkey" FOREIGN KEY ("sesiId") REFERENCES "SesiUjian"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PesertaSesi" ADD CONSTRAINT "PesertaSesi_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jawaban" ADD CONSTRAINT "Jawaban_pesertaId_fkey" FOREIGN KEY ("pesertaId") REFERENCES "PesertaSesi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jawaban" ADD CONSTRAINT "Jawaban_soalId_fkey" FOREIGN KEY ("soalId") REFERENCES "Soal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Nilai" ADD CONSTRAINT "Nilai_pesertaId_fkey" FOREIGN KEY ("pesertaId") REFERENCES "PesertaSesi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

