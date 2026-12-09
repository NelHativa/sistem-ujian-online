import type { Peran } from './auth';

/** Panjang minimal password baru per peran: siswa 8, guru 10, admin 12. */
export const PANJANG_MIN_PASSWORD: Record<Peran, number> = { SISWA: 8, GURU: 10, ADMIN: 12 };

export function panjangMinPassword(peran: Peran) {
  return PANJANG_MIN_PASSWORD[peran];
}

/** Satu-satunya aturan password baru: panjang minimal sesuai peran. Mengembalikan pesan galat, atau null bila valid. */
export function validasiPasswordBaru(password: string, peran: Peran): string | null {
  const min = panjangMinPassword(peran);
  if (password.length < min) return `Password baru minimal ${min} karakter.`;
  return null;
}
