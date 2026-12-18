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
import './muat-env';
import bcrypt from 'bcryptjs';
import { createInterface } from 'readline/promises';
import { normalUsername } from '../src/lib/dataMaster';
import { prisma } from '../src/lib/db';
import { adaUsernameAdminSama } from '../src/lib/usernameAdmin';
import { catatLog } from '../src/lib/log';
import { DEFAULTS, setPengaturan, type Pengaturan } from '../src/lib/settings';

const PANJANG_PASSWORD_MINIMAL = 12;

/** Sama dengan nilai bawaan, kecuali fitur ganti password: di produksi langsung aktif. */
const PENGATURAN_AWAL: Pengaturan = { ...DEFAULTS, gantiPasswordAktif: true };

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
  const baru = (Object.keys(PENGATURAN_AWAL) as (keyof Pengaturan)[]).filter((kunci) => !sudahAda.has(kunci));
  for (const kunci of baru) await setPengaturan(kunci, PENGATURAN_AWAL[kunci]);
  return baru.length;
}

async function main(): Promise<void> {
  const sudahAdaUtama = (await prisma.admin.count({ where: { peran: 'UTAMA' } })) > 0;
  if (sudahAdaUtama) {
    console.log('Admin Utama sudah ada. Setup tidak mengubah apa pun.');
    return;
  }

  const usernameMentah = argumen('username');
  const nama = argumen('nama');
  if (!usernameMentah || !nama) throw new Error('Pemakaian: npm run setup -- --username <username> --nama "<nama>"');
  // Pola dan huruf kecil sama dengan form akun admin (src/lib/dataMaster.ts), dan login mencocokkannya tanpa membedakan huruf besar/kecil.
  const username = normalUsername(usernameMentah);
  if (await adaUsernameAdminSama(prisma, username)) throw new Error(`Username "${username}" sudah dipakai.`);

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
