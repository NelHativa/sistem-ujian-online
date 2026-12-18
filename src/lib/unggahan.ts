import path from 'path';

/** Nama file gambar soal yang aman dipakai sebagai nama di folder unggahan (tanpa folder, hanya huruf, angka, titik, minus, garis bawah). Baca dan tulis file lewat penyimpanan.ts (P3-16). */
export function namaAman(nama: string) {
  const base = path.basename(nama);
  return /^[a-zA-Z0-9._-]+$/.test(base) ? base : null;
}
