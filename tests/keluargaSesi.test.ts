import { describe, expect, it } from 'vitest';
import type { PeriodeTersimpan } from '../src/lib/aturanPeriode';
import { kelompokkanKeluarga, tahunAjaranSah } from '../src/lib/keluargaSesi';

const PERIODE: PeriodeTersimpan[] = [
  { id: 1, tahunAjaran: '2101/2102', semester: 'GANJIL', mulai: '2101-07-01', selesai: '2101-12-31' },
  { id: 2, tahunAjaran: '2101/2102', semester: 'GENAP', mulai: '2102-01-01', selesai: '2102-06-30' },
  { id: 3, tahunAjaran: '2102/2103', semester: 'GANJIL', mulai: '2102-07-01', selesai: '2102-12-31' },
];
const sesi = (id: number, tanggal: string, sesiIndukId: number | null = null) => ({ id, sesiIndukId, mulai: new Date(`${tanggal}T01:00:00Z`) });

describe('keluarga sesi per tahun ajaran', () => {
  it('susulan mengikuti tahun ajaran induknya walau tanggalnya sudah masuk tahun berikutnya', () => {
    const k = kelompokkanKeluarga([sesi(1, '2102-06-20'), sesi(2, '2102-07-05', 1), sesi(3, '2102-07-06')], PERIODE);
    expect(k.map((x) => [x.induk.id, x.periode.tahunAjaran, x.sesi.map((s) => s.id), x.utuh])).toEqual([
      [1, '2101/2102', [1, 2], true],
      [3, '2102/2103', [3], true],
    ]);
  });

  it('rantai susulan lama naik sampai sesi Reguler', () => {
    expect(kelompokkanKeluarga([sesi(3, '2102-07-09', 2), sesi(2, '2102-07-05', 1), sesi(1, '2102-06-20')], PERIODE).map((x) => [x.induk.id, x.sesi.map((s) => s.id).sort()])).toEqual([[1, [1, 2, 3]]]);
  });

  it('induk yang hilang atau melingkar ditandai tidak utuh', () => {
    expect(kelompokkanKeluarga([sesi(5, '2102-03-01', 99)], PERIODE)).toMatchObject([{ induk: { id: 5 }, utuh: false }]);
    expect(kelompokkanKeluarga([sesi(6, '2102-03-01', 7), sesi(7, '2102-03-01', 6)], PERIODE).every((x) => !x.utuh)).toBe(true);
  });

  it('tahun ajaran harus berbentuk dua tahun berurutan', () => {
    for (const t of ['2026/2027', '2101/2102']) expect(tahunAjaranSah(t)).toBe(true);
    for (const t of ['2026/2028', '2026-2027', '2026/2027 ', '', null, undefined, 2026, ['2026/2027']]) expect(tahunAjaranSah(t)).toBe(false);
  });
});
