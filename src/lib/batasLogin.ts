import type { Peran } from './auth';

/**
 * Batas percobaan login per akun dan per IP. Modul murni (tanpa akses DB) supaya bisa dites.
 * Pemakaian: route login (`src/app/api/auth/login/route.ts`) setelah captcha lolos, sebelum password diperiksa.
 */

export type BatasLogin = { maks: number; jendelaMenit: number };

/** Per akun: 5 kali gagal dalam 15 menit mengunci akun itu. Login yang berhasil mereset hitungannya. */
export const BATAS_AKUN: BatasLogin = { maks: 5, jendelaMenit: 15 };

/**
 * Per IP: 100 kali gagal dalam 15 menit. Sengaja longgar, karena seluruh siswa satu sekolah biasanya keluar lewat
 * satu IP publik (NAT). Batas kecil akan mengunci seluruh kelas setelah beberapa siswa salah ketik password.
 */
export const BATAS_IP: BatasLogin = { maks: 100, jendelaMenit: 15 };

export type PercobaanLogin = { berhasil: boolean; waktu: Date };
export type StatusBatas = { terkunci: boolean; sisaDetik: number };

const MS_PER_MENIT = 60_000;

/**
 * Kunci hitungan per akun. Akun yang ditemukan memakai id akun, supaya NISN dan NIS satu siswa berbagi hitungan.
 * Akun yang tidak ditemukan memakai id yang diketik, karena tidak ada id akun untuk dikunci.
 */
export function kunciAkun(peran: Peran, idMasuk: string, akunId: number | null) {
  if (akunId != null) return `akun:${peran}:#${akunId}`;
  return `akun:${peran}:${idMasuk.toLowerCase()}`;
}

export function kunciIp(ip: string | null) {
  return ip ? `ip:${ip}` : null;
}

/**
 * Hanya gagal yang terjadi setelah berhasil terakhir dan masih di dalam jendela yang dihitung.
 * `sisaDetik` adalah waktu sampai hitungan turun di bawah `maks`, yaitu saat gagal ke-(n - maks + 1) keluar dari jendela.
 */
export function statusBatas(percobaan: PercobaanLogin[], now: Date, batas: BatasLogin): StatusBatas {
  const awalJendela = now.getTime() - batas.jendelaMenit * MS_PER_MENIT;
  const dalamJendela = percobaan.filter((p) => p.waktu.getTime() > awalJendela);
  const berhasilTerakhir = dalamJendela.reduce((terakhir, p) => (p.berhasil ? Math.max(terakhir, p.waktu.getTime()) : terakhir), -Infinity);
  const gagal = dalamJendela
    .filter((p) => !p.berhasil && p.waktu.getTime() > berhasilTerakhir)
    .map((p) => p.waktu.getTime())
    .sort((a, b) => a - b);

  const indeksKeluar = gagal.length - batas.maks;
  if (indeksKeluar < 0) return { terkunci: false, sisaDetik: 0 };
  const sisaMs = gagal[indeksKeluar] + batas.jendelaMenit * MS_PER_MENIT - now.getTime();
  return { terkunci: true, sisaDetik: Math.max(1, Math.ceil(sisaMs / 1000)) };
}

/** Pesan tunggu dibulatkan ke atas, minimal 1 menit. */
export function menitTunggu(sisaDetik: number) {
  return Math.max(1, Math.ceil(sisaDetik / 60));
}
