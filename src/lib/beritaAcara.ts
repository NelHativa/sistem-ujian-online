// Aturan berita acara pelaksanaan ujian (fungsi murni, tanpa akses database).
import type { Prisma } from '@prisma/client';
import { objekJson } from './kolomJson';
import type { FaseSesi } from './waktu';

export type RekapKehadiran = {
  terdaftar: number;
  hadir: number;
  terlambat: number;
  tidakHadir: number;
  /** Peserta yang belum masuk sama sekali saat rekap dibuat (sesi belum ditutup). */
  belumMasuk: number;
  pelanggar: number;
  daftarTidakHadir: { nama: string; kelas: string; noUrut: number }[];
};

type PesertaRekap = { nama: string; kelas: string; noUrut: number; kehadiran: string; jamMasuk: string | Date | null; pelanggaran: number };

/** Ambang pelanggaran yang memicu sirine dan dianggap pelanggar di dashboard (PANTAU-07). */
const AMBANG_PELANGGAR = 3;

export function rekapKehadiran(peserta: PesertaRekap[]): RekapKehadiran {
  const tidakHadir = peserta.filter((p) => p.kehadiran === 'TIDAK_HADIR');
  return {
    terdaftar: peserta.length,
    hadir: peserta.filter((p) => p.kehadiran === 'HADIR').length,
    terlambat: peserta.filter((p) => p.kehadiran === 'TERLAMBAT').length,
    tidakHadir: tidakHadir.length,
    belumMasuk: peserta.filter((p) => p.kehadiran === 'BELUM' && !p.jamMasuk).length,
    pelanggar: peserta.filter((p) => p.pelanggaran >= AMBANG_PELANGGAR).length,
    daftarTidakHadir: tidakHadir.map((p) => ({ nama: p.nama, kelas: p.kelas, noUrut: p.noUrut })),
  };
}

/** Daftar siswa per kelas untuk ditampilkan. Urutan kelas dan siswa mengikuti daftar asalnya. */
export function kelompokPerKelas<T extends { kelas: string }>(daftar: T[]): { kelas: string; siswa: T[] }[] {
  const kelompok = new Map<string, T[]>();
  for (const s of daftar) kelompok.set(s.kelas, [...(kelompok.get(s.kelas) ?? []), s]);
  return [...kelompok].map(([kelas, siswa]) => ({ kelas, siswa }));
}

export const REKAP_KOSONG: RekapKehadiran = { terdaftar: 0, hadir: 0, terlambat: 0, tidakHadir: 0, belumMasuk: 0, pelanggar: 0, daftarTidakHadir: [] };

/** Rekap dari kolom Json. Nilai yang bukan objek dibaca sebagai rekap kosong. */
export function parseRekap(json: Prisma.JsonValue | undefined): RekapKehadiran {
  return { ...REKAP_KOSONG, ...(objekJson(json) as Partial<RekapKehadiran>) };
}

/**
 * Berita acara boleh difinalkan setelah sesi ditutup: saat itulah penjadwal menandai siswa yang tidak
 * pernah masuk sebagai Tidak hadir, sehingga rekap kehadiran sudah lengkap.
 * Mengembalikan pesan penolakan, atau null bila boleh.
 */
export function alasanTolakFinal(fase: FaseSesi, status: string): string | null {
  if (status === 'FINAL') return 'Berita acara sudah final dan tidak dapat diubah.';
  if (fase !== 'DITUTUP') return 'Berita acara baru dapat difinalkan setelah sesi ditutup (seluruh jawaban terkumpul).';
  return null;
}

/** Draf boleh disimpan kapan saja sebelum final. */
export function alasanTolakSimpan(status: string): string | null {
  return status === 'FINAL' ? 'Berita acara sudah final dan tidak dapat diubah.' : null;
}

export const BATAS_RUANG = 60;
export const BATAS_CATATAN = 2000;

export const LABEL_STATUS_BA: Record<string, string> = { BELUM: 'Belum diisi', DRAF: 'Draf', FINAL: 'Final' };
