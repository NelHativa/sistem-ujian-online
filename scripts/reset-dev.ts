/**
 * Reset data pengembangan: hapus seluruh data di PostgreSQL, terapkan ulang migrasi, lalu isi data contoh (prisma/seed.ts).
 * Khusus pengembangan lokal. Ditolak di produksi dan ke database yang bukan lokal (lihat penjaga-dev.ts).
 * Database harus sudah berjalan (npm run db:up) dan DATABASE_URL terisi di .env.
 * Argumen diteruskan ke seed, mis.: npm run dev:reset -- --mulai 09:00
 */
import { execSync } from 'child_process';
import { pastikanDataPengembangan } from './penjaga-dev';

try {
  process.loadEnvFile('.env');
} catch {
  /* .env opsional */
}
pastikanDataPengembangan();

execSync('npx prisma migrate reset --force --skip-seed --skip-generate', { stdio: 'inherit' });
const args = process.argv.slice(2).map((a) => JSON.stringify(a)).join(' ');
execSync(`npx tsx prisma/seed.ts ${args}`, { stdio: 'inherit' });
