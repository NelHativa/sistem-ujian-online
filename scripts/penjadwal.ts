/**
 * Penjadwal sebagai proses terpisah (WAKTU-03, ABS-04). Dipakai di produksi (VPS) dengan PENJADWAL_TERPISAH=1.
 *
 * Pemakaian:
 *   npm run penjadwal
 */
import './muat-env';
import { prisma } from '../src/lib/db';
import { INTERVAL_SAPU_MS, putaranPenjadwal, tungguPemeliharaan } from '../src/lib/penutupan';

let putaranAktif: Promise<void> | null = null;

function jalankanPutaran() {
  if (putaranAktif) return;
  putaranAktif = putaranPenjadwal('terpisah')
    .then((ditutup) => {
      if (ditutup > 0) console.log(`[penjadwal] ${ditutup} sesi ditutup`);
    })
    .catch((e: unknown) => console.error('[penjadwal] putaran gagal, dicoba lagi pada putaran berikutnya', e))
    .finally(() => {
      putaranAktif = null;
    });
}

console.log(`[penjadwal] proses terpisah dimulai (PID ${process.pid}), menyapu sesi tiap ${INTERVAL_SAPU_MS / 1000} detik`);
const timer = setInterval(jalankanPutaran, INTERVAL_SAPU_MS);

let sedangBerhenti = false;

async function berhenti(sinyal: NodeJS.Signals) {
  if (sedangBerhenti) return;
  sedangBerhenti = true;
  clearInterval(timer);
  await putaranAktif;
  await tungguPemeliharaan();
  await prisma.$disconnect();
  console.log(`[penjadwal] berhenti (${sinyal})`);
  process.exit(0);
}

process.on('SIGINT', () => void berhenti('SIGINT'));
process.on('SIGTERM', () => void berhenti('SIGTERM'));
