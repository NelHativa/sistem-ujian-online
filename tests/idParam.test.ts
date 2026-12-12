import { describe, expect, it } from 'vitest';
import { ID_MAKS, idSah } from '../src/lib/idParam';

// P3-15: id dari parameter URL harus bilangan bulat positif yang muat di kolom Int sebelum diteruskan ke Prisma.
describe('idSah', () => {
  it('menerima bilangan bulat positif', () => {
    expect(idSah(1)).toBe(true);
    expect(idSah(42)).toBe(true);
    expect(idSah(Number('17'))).toBe(true);
    expect(idSah(ID_MAKS)).toBe(true);
  });

  it('menolak hasil Number() dari teks yang bukan angka', () => {
    expect(idSah(Number('abc'))).toBe(false);
    expect(idSah(Number('12abc'))).toBe(false);
    expect(idSah(Number(undefined))).toBe(false);
  });

  it('menolak NaN, tak hingga, pecahan, nol, dan negatif', () => {
    expect(idSah(NaN)).toBe(false);
    expect(idSah(Infinity)).toBe(false);
    expect(idSah(-Infinity)).toBe(false);
    expect(idSah(1.5)).toBe(false);
    expect(idSah(0)).toBe(false);
    expect(idSah(Number(''))).toBe(false);
    expect(idSah(-3)).toBe(false);
  });

  it('menolak angka di luar jangkauan kolom Int (int4)', () => {
    expect(idSah(ID_MAKS + 1)).toBe(false);
    expect(idSah(1e20)).toBe(false);
    expect(idSah(Number.MAX_SAFE_INTEGER)).toBe(false);
  });
});
