import { describe, expect, it } from 'vitest';
import { acakDeterministik, acakPerTipe } from '../src/lib/acak';

const soal = [
  { id: 1, tipe: 'PG' },
  { id: 2, tipe: 'PG' },
  { id: 3, tipe: 'PG' },
  { id: 4, tipe: 'PG' },
  { id: 5, tipe: 'PGK' },
  { id: 6, tipe: 'PGK' },
  { id: 7, tipe: 'BS' },
  { id: 8, tipe: 'ESAI' },
  { id: 9, tipe: 'ESAI' },
  { id: 10, tipe: 'PG' },
];

describe('acakPerTipe (Jo #1)', () => {
  it('setiap posisi tetap diisi soal bertipe sama', () => {
    for (const seed of [1, 42, 123456, 2 ** 31 - 1]) {
      const hasil = acakPerTipe(soal, seed);
      expect(hasil.map((s) => s.tipe)).toEqual(soal.map((s) => s.tipe));
    }
  });

  it('tidak ada soal yang hilang atau ganda', () => {
    const hasil = acakPerTipe(soal, 99);
    expect(hasil.map((s) => s.id).sort((a, b) => a - b)).toEqual(soal.map((s) => s.id));
  });

  it('deterministik per seed dan berbeda antarsiswa', () => {
    expect(acakPerTipe(soal, 7)).toEqual(acakPerTipe(soal, 7));
    const urutan = new Set(Array.from({ length: 20 }, (_, i) => acakPerTipe(soal, i + 1).map((s) => s.id).join(',')));
    expect(urutan.size).toBeGreaterThan(1);
  });

  it('tidak mengubah array masukan', () => {
    const salinan = soal.map((s) => ({ ...s }));
    acakPerTipe(soal, 5);
    expect(soal).toEqual(salinan);
  });

  it('acakDeterministik tetap memberi urutan opsi yang sama untuk seed dan salt yang sama', () => {
    expect(acakDeterministik([1, 2, 3, 4], 10, 3)).toEqual(acakDeterministik([1, 2, 3, 4], 10, 3));
  });
});
