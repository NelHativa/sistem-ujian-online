/**
 * Setup produksi: membuat Admin Utama pertama dan mengisi Pengaturan awal.
 * Aman dijalankan ulang. Bila Admin Utama sudah ada, skrip keluar tanpa mengubah apa pun.
 *
 * Pemakaian:
 *   npm run setup -- --username <username> --nama "<nama>"
 *   SETUP_ADMIN_PASSWORD='<password>' npm run setup -- --username <username> --nama "<nama>"
 *
 * Password diambil dari SETUP_ADMIN_PASSWORD. Bila kosong dan terminal interaktif, skrip menanyakannya.
 * Password tampil di layar saat diketik, jadi bersihkan riwayat terminal setelah selesai.
 */
import bcrypt from 'bcryptjs';
import { createInterface } from 'readline/promises';
import { prisma } from '../src/lib/db';
import { catatLog } from '../src/lib/log';
import { setPengaturan, type Pengaturan } from '../src/lib/settings';

const PANJANG_PASSWORD_MINIMAL = 12;
const POLA_USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/i;

const PENGATURAN_AWAL: [keyof Pengaturan, string | number | boolean][] = [
  ['namaSekolah', 'SMAS Bina Taruna'],
  ['tahunAjaran', '2026/2027'],
  ['semester', 'Ganjil'],
  ['toleransiEditMenit', 1],
  ['toleransiKumpulMenit', 15],
  ['batasTerlambatDefault', 10],
  ['gantiPasswordAktif', true],
];

function argumen(nama: string): string | undefined {
  const i = process.argv.indexOf(`--${nama}`);
  const nilai = i >= 0 ? process.argv[i + 1] : undefined;
  return nilai?.trim() || undefined;
}

async function ambilPassword(): Promise<string> {
  const dariEnv = process.env.SETUP_ADMIN_PASSWORD;
  if (dariEnv) return dariEnv;
  if (!process.stdin.isTTY) throw new Error('SETUP_ADMIN_PASSWORD belum diisi, dan terminal tidak interaktif.');

  console.log('Catatan: password tampil saat diketik. Bersihkan riwayat terminal setelah selesai.');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await rl.question(`Password Admin Utama (minimal ${PANJANG_PASSWORD_MINIMAL} karakter): `);
  } finally {
    rl.close();
  }
}

/** Hanya mengisi kunci yang belum ada, supaya nilai yang sudah diubah admin tidak tertimpa. */
async function isiPengaturanAwal(): Promise<number> {
  const sudahAda = new Set((await prisma.pengaturan.findMany({ select: { kunci: true } })).map((p) => p.kunci));
  const baru = PENGATURAN_AWAL.filter(([kunci]) => !sudahAda.has(kunci));
  for (const [kunci, nilai] of baru) await setPengaturan(kunci, nilai);
  return baru.length;
}

async function main(): Promise<void> {
  const sudahAdaUtama = (await prisma.admin.count({ where: { peran: 'UTAMA' } })) > 0;
  if (sudahAdaUtama) {
    console.log('Admin Utama sudah ada. Setup tidak mengubah apa pun.');
    return;
  }

  const username = argumen('username');
  const nama = argumen('nama');
  if (!username || !nama) throw new Error('Pemakaian: npm run setup -- --username <username> --nama "<nama>"');
  if (!POLA_USERNAME.test(username)) throw new Error('Username 3-32 karakter: huruf, angka, titik, garis bawah, atau strip.');
  if (await prisma.admin.findUnique({ where: { username }, select: { id: true } })) throw new Error(`Username "${username}" sudah dipakai.`);

  const password = await ambilPassword();
  if (password.length < PANJANG_PASSWORD_MINIMAL) throw new Error(`Password minimal ${PANJANG_PASSWORD_MINIMAL} karakter.`);

  // Pengaturan ditulis lebih dulu: bila langkah berikutnya gagal, menjalankan ulang skrip tetap aman.
  const jumlahPengaturan = await isiPengaturanAwal();
  await prisma.admin.create({
    data: { username, nama, peran: 'UTAMA', passwordHash: await bcrypt.hash(password, 10) },
  });
  await catatLog({ kode: 'ADMIN_DIBUAT_SETUP', aktorTipe: 'SISTEM', data: { username, nama } });

  console.log(`Admin Utama "${username}" dibuat. Pengaturan awal ditambahkan untuk ${jumlahPengaturan} kunci.`);
  console.log('Login admin: buka halaman utama, lalu ketuk logo sekolah 5 kali dalam 3 detik.');
}

main()
  .catch((e: unknown) => {
    console.error(`Gagal: ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
