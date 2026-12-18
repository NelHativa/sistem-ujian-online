import { describe, expect, it } from 'vitest';
import {
  bacaPeriode,
  labelPeriode,
  nilaiPeriode,
  periodeBertumpuk,
  periodeDariTanggal,
  periodeSesi,
  periodeTercakup,
  periodeUntuk,
  urutPeriode,
  type Periode,
  type PeriodeTersimpan,
} from '../src/lib/aturanPeriode';

const GANJIL: Periode = { tahunAjaran: '2026/2027', semester: 'GANJIL' };
const GENAP: Periode = { tahunAjaran: '2026/2027', semester: 'GENAP' };

/** Periode sekolah yang sengaja berbeda dari hitungan Juli–Juni: Genap mulai 14 Desember, ada celah di akhir tahun ajaran. */
const DAFTAR: PeriodeTersimpan[] = [
  { id: 1, ...GANJIL, mulai: '2026-07-13', selesai: '2026-12-13' },
  { id: 2, ...GENAP, mulai: '2026-12-14', selesai: '2027-06-12' },
];

describe('hitungan lama Juli–Juni', () => {
  it('Juli–Desember Ganjil, Januari–Juni Genap; batas bulan memakai WIB', () => {
    expect(periodeDariTanggal(new Date('2026-12-07T03:00:00Z'))).toEqual(GANJIL);
    expect(periodeDariTanggal(new Date('2027-03-10T03:00:00Z'))).toEqual(GENAP);
    // 30 Juni 18.00 UTC = 1 Juli 01.00 WIB
    expect(periodeDariTanggal(new Date('2027-06-30T18:00:00Z'))).toEqual({ tahunAjaran: '2027/2028', semester: 'GANJIL' });
  });
});

describe('periode dari daftar yang diatur admin', () => {
  it.each([
    ['2026-07-12T16:59:59Z', null], // 12 Juli 23.59.59 WIB
    ['2026-07-12T17:00:00Z', GANJIL], // 13 Juli 00.00 WIB
    ['2026-12-13T16:59:59Z', GANJIL], // 13 Desember 23.59.59 WIB, hari terakhir ikut
    ['2026-12-13T17:00:00Z', GENAP], // 14 Desember 00.00 WIB
    ['2027-06-12T16:59:59Z', GENAP],
    ['2027-06-12T17:00:00Z', null],
  ])('%s memakai tanggal WIB dan kedua ujung ikut tercakup', (waktu, harapan) => {
    const p = periodeTercakup(new Date(waktu), DAFTAR);
    expect(p ? { tahunAjaran: p.tahunAjaran, semester: p.semester } : null).toEqual(harapan);
  });

  it('tanggal yang tercakup mengikuti daftar, bukan hitungan Juli–Juni', () => {
    expect(periodeUntuk(new Date('2026-12-20T03:00:00Z'), DAFTAR)).toEqual(GENAP);
    expect(periodeSesi({ mulai: new Date('2026-12-20T03:00:00Z') }, DAFTAR)).toEqual(GENAP);
  });

  it('tanggal di luar semua periode, atau daftar kosong, kembali ke hitungan Juli–Juni', () => {
    expect(periodeUntuk(new Date('2027-06-20T03:00:00Z'), DAFTAR)).toEqual(GENAP);
    expect(periodeUntuk(new Date('2025-09-01T03:00:00Z'), DAFTAR)).toEqual({ tahunAjaran: '2025/2026', semester: 'GANJIL' });
    expect(periodeUntuk(new Date('2026-12-20T03:00:00Z'), [])).toEqual(GANJIL);
  });

  it('tumpang tindih: berbagi satu hari pun ditolak, bersebelahan boleh', () => {
    const r = (mulai: string, selesai: string) => ({ mulai, selesai });
    const ada = r('2026-07-01', '2026-12-31');
    expect(periodeBertumpuk(ada, r('2027-01-01', '2027-06-30'))).toBe(false);
    expect(periodeBertumpuk(ada, r('2026-01-01', '2026-06-30'))).toBe(false);
    expect(periodeBertumpuk(ada, r('2026-12-31', '2027-06-30'))).toBe(true);
    expect(periodeBertumpuk(ada, r('2026-01-01', '2026-07-01'))).toBe(true);
    expect(periodeBertumpuk(ada, r('2026-08-01', '2026-08-31'))).toBe(true);
    expect(periodeBertumpuk(ada, r('2026-01-01', '2027-12-31'))).toBe(true);
  });
});

describe('tampilan dan parameter URL', () => {
  it('label memakai nama semester, parameter dibaca ketat, dan urutan terbaru dulu', () => {
    expect(labelPeriode(GANJIL)).toBe('2026/2027 Ganjil');
    expect(bacaPeriode(nilaiPeriode(GANJIL))).toEqual(GANJIL);
    for (const x of [undefined, null, '', '2026|GANJIL', '2026/2027|TENGAH', '2026/2027 GANJIL']) expect(bacaPeriode(x)).toBeNull();
    const daftar: Periode[] = [GANJIL, GENAP, { tahunAjaran: '2025/2026', semester: 'GENAP' }];
    expect([...daftar].sort(urutPeriode).map(labelPeriode)).toEqual(['2026/2027 Genap', '2026/2027 Ganjil', '2025/2026 Genap']);
  });
});
