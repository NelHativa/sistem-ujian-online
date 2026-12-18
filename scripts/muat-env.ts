/**
 * Memuat .env dari folder kerja. Impor modul ini PALING ATAS di skrip yang memakai src/lib/db atau src/lib/penyimpanan:
 * keduanya membaca env saat dimuat, dan tanpa ini client Prisma diam-diam memakai .env di root repo.
 * Env yang sudah di-export tidak ditimpa.
 */
try {
  process.loadEnvFile('.env');
} catch {
  /* .env opsional */
}
