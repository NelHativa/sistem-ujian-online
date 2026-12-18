// Aturan siapa yang boleh ikut sesi susulan (SUS-03, P3-01, P3-02). Fungsi murni; akses database ada di src/lib/susulan.ts.
import type { Kehadiran, StatusSiswa } from '@prisma/client';
import { samaPeriode, periodeSesi, type Periode, type PeriodeTersimpan } from './aturanPeriode';

/** Satu baris peserta siswa di keluarga sesi (sesi Reguler beserta semua susulannya). */
export type BarisSusulan = { pesertaId: number; siswaId: number; kelasId: number; kehadiran: Kehadiran; jamKumpul: Date | null };

export type AlasanTolakSusulan = 'BUKAN_PESERTA' | 'NONAKTIF' | 'SUDAH_KUMPUL' | 'BELUM_TIDAK_HADIR';

/** Keikutsertaan paling akhir: id peserta terbesar. Susulan selalu dibuat setelah induknya ditutup, jadi urutan pembuatan sama dengan urutan kejadian. */
export function barisTerakhir<T extends { pesertaId: number }>(baris: readonly T[]): T | null {
  return baris.reduce<T | null>((hasil, b) => (!hasil || b.pesertaId > hasil.pesertaId ? b : hasil), null);
}

/**
 * Alasan seorang siswa ditolak dari susulan, atau null bila boleh. Urutannya: bukan peserta, nonaktif, sudah mengumpulkan, lalu
 * keikutsertaan terakhirnya bukan Tidak hadir (misalnya sudah dijadwalkan di susulan lain yang belum berjalan).
 * - `keluarga`: baris siswa ini di sesi Reguler dan semua susulannya.
 * - `kumpulSetara`: jam mulai sesi lain (di luar keluarga) bermapel, jenis ujian, dan tingkat paket yang sama yang sudah ia kumpulkan.
 *   Susulan diwakili jam mulai sesi induknya. Hanya yang satu periode dengan sesi induk yang menolak (PTS Ganjil tidak menghalangi PTS Genap).
 */
export function alasanTolakSusulan(o: {
  siswa: { status: StatusSiswa };
  keluarga: readonly BarisSusulan[];
  kumpulSetara: readonly Date[];
  periodeInduk: Periode;
  daftarPeriode: readonly PeriodeTersimpan[];
}): AlasanTolakSusulan | null {
  if (!o.keluarga.length) return 'BUKAN_PESERTA';
  if (o.siswa.status !== 'AKTIF') return 'NONAKTIF';
  if (o.keluarga.some((b) => b.jamKumpul)) return 'SUDAH_KUMPUL';
  if (o.kumpulSetara.some((mulai) => samaPeriode(periodeSesi({ mulai }, o.daftarPeriode), o.periodeInduk))) return 'SUDAH_KUMPUL';
  if (barisTerakhir(o.keluarga)?.kehadiran !== 'TIDAK_HADIR') return 'BELUM_TIDAK_HADIR';
  return null;
}
