/**
 * Judul besar di panel kiri halaman login (`LoginShell`), diatur Admin Utama di menu Pengaturan.
 * Modul murni, karena batas panjangnya dipakai server dan form.
 */

export const JUDUL_LOGIN_BAWAAN = 'Ujian sekolah tanpa kertas, tertib waktu, dan tercatat.';

export const PANJANG_JUDUL_LOGIN = 120;

/** Judul dengan spasi yang sudah dirapikan, atau null bila kosong, terlalu panjang, atau bukan teks. */
export function rapikanJudulLogin(isi: unknown): string | null {
  if (typeof isi !== 'string') return null;
  const judul = isi.replace(/\s+/g, ' ').trim();
  return judul && judul.length <= PANJANG_JUDUL_LOGIN ? judul : null;
}
