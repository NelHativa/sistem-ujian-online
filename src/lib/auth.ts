import { randomBytes } from 'crypto';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { prisma } from './db';
import { MENIT_MS } from './satuanWaktu';

export type Peran = 'SISWA' | 'GURU' | 'ADMIN';

export const NAMA_COOKIE: Record<Peran, string> = {
  SISWA: 'sid_siswa',
  GURU: 'sid_guru',
  ADMIN: 'sid_admin',
};

/**
 * Halaman tujuan bila belum/tidak lagi login (logout, ganti password). Admin tidak punya halaman login sendiri (Saran #1):
 * form-nya tersembunyi di halaman utama, jadi alamat apa pun yang dikirim ke klien tidak boleh menunjuk ke sana.
 */
export const LOGIN_PERAN: Record<Peran, string> = { SISWA: '/siswa', GURU: '/guru', ADMIN: '/' };
export const BERANDA_PERAN: Record<Peran, string> = { SISWA: '/ujian', GURU: '/guru/beranda', ADMIN: '/admin/beranda' };
/** Halaman wajib ganti password. Akun dengan `harusGantiPassword` hanya diarahkan ke sini. */
export const GANTI_PASSWORD_PERAN: Record<Peran, string> = {
  SISWA: '/ganti-password/siswa',
  GURU: '/ganti-password/guru',
  ADMIN: '/ganti-password/admin',
};

/** Pesan 403 untuk API staf bila akun yang login masih wajib ganti password. Halaman memakai redirect, bukan pesan ini. */
export const PESAN_GANTI_PASSWORD_API = 'Ganti password terlebih dahulu.';

/** AUTH-09: sesi login dianggap kedaluwarsa setelah tidak aktif selama ini. */
export const BATAS_TIDAK_AKTIF_MS = 120 * MENIT_MS;

export function sesiMasihAktif(s: { aktif: boolean; lastSeen: Date }) {
  return s.aktif && Date.now() - s.lastSeen.getTime() < BATAS_TIDAK_AKTIF_MS;
}

export function idSesiBaru() {
  return randomBytes(24).toString('hex');
}

/**
 * Atribut cookie sesi. `secure` aktif di produksi, kecuali COOKIE_SECURE=0 (uji build produksi lewat HTTP di laptop).
 * SameSite ketat untuk guru dan admin; siswa memakai lax supaya tautan dari luar tetap terbaca.
 */
export function opsiCookieSesi(peran: Peran) {
  const sameSite: 'lax' | 'strict' = peran === 'SISWA' ? 'lax' : 'strict';
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== '0',
    sameSite,
    path: '/',
    maxAge: 12 * 60 * 60,
  };
}

async function sesiLoginDariCookie(peran: Peran) {
  const jar = await cookies();
  const sid = jar.get(NAMA_COOKIE[peran])?.value;
  if (!sid) return null;
  const s = await prisma.sesiLogin.findUnique({ where: { id: sid } });
  if (!s || s.akunTipe !== peran || !sesiMasihAktif(s)) return null;
  if (Date.now() - s.lastSeen.getTime() > 30_000) {
    await prisma.sesiLogin.update({ where: { id: sid }, data: { lastSeen: new Date() } });
  }
  return s;
}

/** Akun nonaktif (status siswa bukan AKTIF, atau aktif=false) dianggap tidak login, sehingga sesi yang berjalan ikut berakhir. */
export async function siswaLogin() {
  const s = await sesiLoginDariCookie('SISWA');
  if (!s) return null;
  const siswa = await prisma.siswa.findUnique({ where: { id: s.akunId }, include: { kelas: true } });
  return siswa && siswa.status === 'AKTIF' ? { sesiLogin: s, siswa } : null;
}

export async function guruLogin() {
  const s = await sesiLoginDariCookie('GURU');
  if (!s) return null;
  const guru = await prisma.guru.findUnique({
    where: { id: s.akunId },
    include: { penugasan: { include: { mapel: true, kelas: true } } },
  });
  return guru && guru.aktif ? { sesiLogin: s, guru } : null;
}

export async function adminLogin() {
  const s = await sesiLoginDariCookie('ADMIN');
  if (!s) return null;
  const admin = await prisma.admin.findUnique({ where: { id: s.akunId }, include: { grup: true } });
  if (!admin || !admin.aktif) return null;
  const grupIds =
    admin.peran === 'UTAMA'
      ? (await prisma.grupKelas.findMany({ select: { id: true } })).map((g) => g.id)
      : admin.grup.map((g) => g.grupId);
  return { sesiLogin: s, admin, grupIds };
}

/** Akun yang sedang login untuk satu peran, tanpa redirect. Dipakai API dan halaman ganti password. */
export async function akunLoginPeran(peran: Peran) {
  if (peran === 'SISWA') {
    const a = await siswaLogin();
    return a && { sesiId: a.sesiLogin.id, id: a.siswa.id, passwordHash: a.siswa.passwordHash, harusGantiPassword: a.siswa.harusGantiPassword };
  }
  if (peran === 'GURU') {
    const a = await guruLogin();
    return a && { sesiId: a.sesiLogin.id, id: a.guru.id, passwordHash: a.guru.passwordHash, harusGantiPassword: a.guru.harusGantiPassword };
  }
  const a = await adminLogin();
  return a && { sesiId: a.sesiLogin.id, id: a.admin.id, passwordHash: a.admin.passwordHash, harusGantiPassword: a.admin.harusGantiPassword };
}

export async function wajibSiswa() {
  const a = await siswaLogin();
  if (!a) redirect(LOGIN_PERAN.SISWA);
  if (a.siswa.harusGantiPassword) redirect(GANTI_PASSWORD_PERAN.SISWA);
  return a;
}

export async function wajibGuru() {
  const a = await guruLogin();
  if (!a) redirect(LOGIN_PERAN.GURU);
  if (a.guru.harusGantiPassword) redirect(GANTI_PASSWORD_PERAN.GURU);
  return a;
}

/** Belum login: 404, bukan redirect, supaya halaman admin tampak tidak ada bagi yang tidak berhak (Saran #1). */
export async function wajibAdmin() {
  const a = await adminLogin();
  if (!a) notFound();
  if (a.admin.harusGantiPassword) redirect(GANTI_PASSWORD_PERAN.ADMIN);
  return a;
}

/** Id kelas yang boleh diakses admin (berdasarkan grupnya). */
export async function kelasIdsAdmin(grupIds: number[]) {
  const kelas = await prisma.kelas.findMany({ where: { grupId: { in: grupIds } }, select: { id: true } });
  return kelas.map((k) => k.id);
}
