// Saran #1 (docs/PERMASALAHAN-DAN-SARAN.md): admin tidak punya halaman login sendiri.
// Form login admin muncul di halaman utama setelah logo sekolah diketuk beberapa kali dalam waktu singkat.
// Ini hanya lapisan penyamar; keamanan tetap dari password, captcha, dan batas percobaan di api/auth/login.

export type AturanKetuk = { jumlah: number; jendelaMs: number };

export const KETUK_ADMIN: AturanKetuk = { jumlah: 5, jendelaMs: 3000 };

/**
 * Catat satu ketukan pada waktu `t` (ms, mis. performance.now()). Jendela geser: ketukan yang sudah `jendelaMs` atau lebih
 * sebelum `t` dibuang. Bila jumlah ketukan tercapai, `terbuka` bernilai true dan riwayat dikosongkan.
 */
export function catatKetukan(riwayat: number[], t: number, aturan: AturanKetuk = KETUK_ADMIN): { riwayat: number[]; terbuka: boolean } {
  const baru = [...riwayat.filter((x) => t - x < aturan.jendelaMs), t];
  if (baru.length >= aturan.jumlah) return { riwayat: [], terbuka: true };
  return { riwayat: baru, terbuka: false };
}
