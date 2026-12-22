// Batas percobaan token per peserta, pengganti captcha kedua di langkah token (Jo #6).
import { MENIT_MS, menitTunggu } from './satuanWaktu';

/** Jumlah token salah berturut-turut sebelum token dikunci. */
export const BATAS_PERCOBAAN_TOKEN = 5;
/** Lama token dikunci setelah batas tercapai, dalam menit. */
export const KUNCI_TOKEN_MENIT = 5;

export type HasilTokenSalah =
  | { terkunci: false; sisaPercobaan: number }
  | { terkunci: true; terkunciSampai: number };

/** Keputusan setelah token salah, dari jumlah percobaan salah sesudah ditambah (`percobaan`). */
export function hasilTokenSalah(percobaan: number, sekarang: number): HasilTokenSalah {
  if (percobaan >= BATAS_PERCOBAAN_TOKEN) return { terkunci: true, terkunciSampai: sekarang + KUNCI_TOKEN_MENIT * MENIT_MS };
  return { terkunci: false, sisaPercobaan: BATAS_PERCOBAAN_TOKEN - percobaan };
}

// P3-25: pemeriksaan "token masih terkunci" memakai `sedangTerkunci()` dari `kunciLayar.ts`, satu fungsi untuk kunci layar dan kunci token.

/** Pesan penolakan selama token terkunci. Di bawah satu menit ditulis dalam detik; selebihnya `menitTunggu()`, sama dengan pesan login (P3-28). */
export function pesanTokenTerkunci(tokenTerkunciSampai: number, sekarang: number) {
  const sisaDetik = Math.max(1, Math.ceil((tokenTerkunciSampai - sekarang) / 1000));
  const sisa = sisaDetik < 60 ? `${sisaDetik} detik` : `${menitTunggu(sisaDetik)} menit`;
  return `Terlalu banyak percobaan token. Coba lagi dalam ${sisa}.`;
}

export function pesanTokenSalah(sisaPercobaan: number) {
  return `Token salah. Sisa percobaan: ${sisaPercobaan}. Tanyakan token kepada pengawas ruang ujian.`;
}
