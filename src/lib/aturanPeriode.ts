// Aturan periode semester (fungsi murni, tanpa akses database, aman diimpor komponen klien). Akses database ada di src/lib/periode.ts.
import type { Semester } from '@prisma/client';
import { isoTanggalWIB } from './format';

export type Periode = { tahunAjaran: string; semester: Semester };

/** Rentang tanggal kalender YYYY-MM-DD; kedua ujungnya ikut tercakup. */
export type RentangTanggal = { mulai: string; selesai: string };

export type DataPeriode = Periode & RentangTanggal;
export type PeriodeTersimpan = DataPeriode & { id: number };

export const LABEL_SEMESTER: Record<Semester, string> = { GANJIL: 'Ganjil', GENAP: 'Genap' };

/** Hitungan bawaan dari tanggal (WIB), mengikuti kalender Juli–Juni. Hanya cadangan untuk tanggal di luar semua periode yang diatur admin. */
export function periodeDariTanggal(d: Date): Periode {
  const [tahun, bulan] = isoTanggalWIB(d).split('-').map(Number);
  return bulan >= 7 ? { tahunAjaran: `${tahun}/${tahun + 1}`, semester: 'GANJIL' } : { tahunAjaran: `${tahun - 1}/${tahun}`, semester: 'GENAP' };
}

/** Periode yang diatur admin dan mencakup tanggal WIB ini, atau null. */
export function periodeTercakup(tanggal: Date, daftar: readonly PeriodeTersimpan[]): PeriodeTersimpan | null {
  const iso = isoTanggalWIB(tanggal);
  return daftar.find((p) => p.mulai <= iso && iso <= p.selesai) ?? null;
}

/** Periode sebuah tanggal. Selalu ada hasilnya: tanggal yang tidak tercakup memakai periodeDariTanggal(). */
export function periodeUntuk(tanggal: Date, daftar: readonly PeriodeTersimpan[]): Periode {
  const p = periodeTercakup(tanggal, daftar);
  return p ? { tahunAjaran: p.tahunAjaran, semester: p.semester } : periodeDariTanggal(tanggal);
}

/** Periode sebuah sesi ujian, dari tanggal mulainya. */
export const periodeSesi = (s: { mulai: Date }, daftar: readonly PeriodeTersimpan[]) => periodeUntuk(s.mulai, daftar);

export const periodeBertumpuk = (a: RentangTanggal, b: RentangTanggal) => a.mulai <= b.selesai && b.mulai <= a.selesai;

export const labelPeriode = (p: Periode) => `${p.tahunAjaran} ${LABEL_SEMESTER[p.semester]}`;
export const samaPeriode = (a: Periode, b: Periode) => a.tahunAjaran === b.tahunAjaran && a.semester === b.semester;
/** Nilai parameter URL untuk periode, mis. "2026/2027|GANJIL". */
export const nilaiPeriode = (p: Periode) => `${p.tahunAjaran}|${p.semester}`;

export function bacaPeriode(teks: string | null | undefined): Periode | null {
  const m = /^(\d{4}\/\d{4})\|(GANJIL|GENAP)$/.exec(teks ?? '');
  return m ? { tahunAjaran: m[1], semester: m[2] as Semester } : null;
}

/** Urutan terbaru dulu: tahun ajaran menurun, lalu Genap sebelum Ganjil. */
export function urutPeriode(a: Periode, b: Periode) {
  if (a.tahunAjaran !== b.tahunAjaran) return a.tahunAjaran < b.tahunAjaran ? 1 : -1;
  if (a.semester === b.semester) return 0;
  return a.semester === 'GENAP' ? -1 : 1;
}
