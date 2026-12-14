import { describe, expect, it } from 'vitest';
import { mengajarMapel, mengampuKelas } from '../src/lib/aturanPenugasan';

describe('mengampuKelas (P3-37)', () => {
  const penugasan = [
    { kelasId: 1, mapelId: 2 },
    { kelasId: 3, mapelId: 4 },
  ];

  it('benar bila kelas dan mapel ada di satu penugasan', () => {
    expect(mengampuKelas(penugasan, 1, 2)).toBe(true);
    expect(mengampuKelas(penugasan, 3, 4)).toBe(true);
  });

  it('salah bila kelas dan mapel berasal dari penugasan yang berbeda', () => {
    expect(mengampuKelas(penugasan, 1, 4)).toBe(false);
    expect(mengampuKelas(penugasan, 3, 2)).toBe(false);
  });

  it('salah bila guru tidak punya penugasan', () => {
    expect(mengampuKelas([], 1, 2)).toBe(false);
  });
});

describe('mengajarMapel (P3-37)', () => {
  const penugasan = [
    { mapelId: 2, kelas: { tingkat: 'X' } },
    { mapelId: 4, kelas: { tingkat: 'XI' } },
  ];

  it('tanpa tingkat: cukup mengajar mapel itu di kelas mana pun', () => {
    expect(mengajarMapel(penugasan, 2)).toBe(true);
    expect(mengajarMapel(penugasan, 5)).toBe(false);
  });

  it('dengan tingkat: mapel dan tingkat harus ada di satu penugasan', () => {
    expect(mengajarMapel(penugasan, 2, 'X')).toBe(true);
    expect(mengajarMapel(penugasan, 2, 'XI')).toBe(false);
  });
});
