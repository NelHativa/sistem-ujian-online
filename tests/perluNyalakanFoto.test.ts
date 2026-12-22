import { describe, expect, it } from 'vitest';
import { perluNyalakanFoto } from '../src/lib/aturanSoal';

// Saran #3: sakelar "Kumpul foto lembar hitungan" menyala otomatis bila ada soal hitungan yang disimpan.
describe('perluNyalakanFoto', () => {
  it('menyala bila ada satu soal hitungan di antara soal biasa', () => {
    expect(perluNyalakanFoto([{ hitungan: false }, { hitungan: true }, { hitungan: false }])).toBe(true);
  });

  it('tidak menyala bila tidak ada soal hitungan', () => {
    expect(perluNyalakanFoto([{ hitungan: false }, { hitungan: false }])).toBe(false);
  });

  it('daftar kosong (mis. impor tanpa baris lolos) tidak menyalakan sakelar', () => {
    expect(perluNyalakanFoto([])).toBe(false);
  });
});
