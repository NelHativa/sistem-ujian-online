// Satuan waktu dalam milidetik dan pembulatan sisa waktu tunggu (P3-40, P3-28).
// Modul murni tanpa impor, jadi aman dipakai di server maupun komponen klien.

export const MENIT_MS = 60_000;
export const JAM_MS = 60 * MENIT_MS;
export const HARI_MS = 24 * JAM_MS;

/** Sisa waktu tunggu dalam menit untuk pesan "coba lagi dalam N menit": dibulatkan ke atas, minimal 1, supaya tidak tertulis "0 menit". */
export function menitTunggu(sisaDetik: number) {
  return Math.max(1, Math.ceil(sisaDetik / 60));
}
