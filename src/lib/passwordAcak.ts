import { randomInt } from 'node:crypto';

// Password awal dan hasil reset akun admin (Raka #9). Tanpa 0/O/o/1/l/I supaya tidak salah baca saat disalin dari layar.
const HURUF_BESAR = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const HURUF_KECIL = 'abcdefghijkmnpqrstuvwxyz';
const ANGKA = '23456789';
export const KARAKTER_PASSWORD = HURUF_BESAR + HURUF_KECIL + ANGKA;

export const PANJANG_PASSWORD_ACAK = 16;
const PANJANG_MINIMAL = 14;

const pilih = (himpunan: string) => himpunan[randomInt(himpunan.length)];

/** Password acak dari CSPRNG: minimal satu huruf besar, huruf kecil, dan angka, lalu diacak urutannya. */
export function buatPasswordAcak(panjang = PANJANG_PASSWORD_ACAK): string {
  if (!Number.isInteger(panjang) || panjang < PANJANG_MINIMAL) throw new Error(`Password acak minimal ${PANJANG_MINIMAL} karakter.`);
  const karakter = [pilih(HURUF_BESAR), pilih(HURUF_KECIL), pilih(ANGKA)];
  while (karakter.length < panjang) karakter.push(pilih(KARAKTER_PASSWORD));
  for (let i = karakter.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [karakter[i], karakter[j]] = [karakter[j], karakter[i]];
  }
  return karakter.join('');
}
