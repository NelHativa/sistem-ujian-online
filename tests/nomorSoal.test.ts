import { describe, expect, it } from 'vitest';
import { rencanaNomorUlang } from '../src/lib/aturanSoal';

describe('rencanaNomorUlang (P3-49)', () => {
  it('menutup celah setelah soal dihapus, hanya soal yang berubah', () => {
    expect(
      rencanaNomorUlang([
        { id: 7, nomor: 1 },
        { id: 8, nomor: 3 },
        { id: 9, nomor: 4 },
      ]),
    ).toEqual([
      { id: 8, nomor: 2 },
      { id: 9, nomor: 3 },
    ]);
  });

  it('nomor yang sudah rapat tidak perlu diubah', () => {
    expect(
      rencanaNomorUlang([
        { id: 1, nomor: 1 },
        { id: 2, nomor: 2 },
        { id: 3, nomor: 3 },
      ]),
    ).toEqual([]);
  });

  it('nomor kembar lama dipisah mengikuti urutan (nomor, id), urut naik', () => {
    expect(
      rencanaNomorUlang([
        { id: 1, nomor: 1 },
        { id: 2, nomor: 2 },
        { id: 3, nomor: 2 },
        { id: 4, nomor: 3 },
      ]),
    ).toEqual([
      { id: 3, nomor: 3 },
      { id: 4, nomor: 4 },
    ]);
  });

  it('paket kosong', () => {
    expect(rencanaNomorUlang([])).toEqual([]);
  });
});
