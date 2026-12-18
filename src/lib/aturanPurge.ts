// Aturan purge tahun ajaran (fungsi murni, aman diimpor komponen klien). Penghapusannya ada di purgeTahunAjaran.ts.
import type { PeriodeTersimpan } from './aturanPeriode';
import { isoTanggalWIB, tanggalPendek } from './format';

/** Ditampilkan di koreksi dan analisis, dan dibalas route nilai, untuk sesi yang sudah dipurge. */
export const PESAN_RINCIAN_DIHAPUS = 'Rincian sudah dihapus saat pergantian tahun ajaran; nilai akhir tetap tersimpan.';

/** Teks yang harus diketik persis oleh Admin Utama sebelum purge. */
export const teksKonfirmasiPurge = (tahunAjaran: string) => `HAPUS ${tahunAjaran}`;

/**
 * Alasan sebuah tahun ajaran belum boleh dipurge, atau null bila boleh. Akhir tahun adalah tanggal selesai periode Genap yang diatur admin. Tanpa
 * periode Genap akhir tahunnya tidak diketahui, jadi ditolak. Tanggal yang tidak masuk akal juga ditolak, karena tahun yang salah ketik membuat
 * tahun ajaran tampak sudah berakhir.
 */
export function alasanTolakPurge(tahunAjaran: string, daftar: readonly PeriodeTersimpan[], now: Date): string | null {
  const [ganjil, genap] = (['GANJIL', 'GENAP'] as const).map((semester) => daftar.find((p) => p.tahunAjaran === tahunAjaran && p.semester === semester));
  if (!genap) return `Periode Genap ${tahunAjaran} belum diatur di Pengaturan, jadi akhir tahun ajarannya tidak diketahui.`;
  if ((ganjil && genap.mulai <= ganjil.selesai) || genap.selesai.slice(0, 4) !== tahunAjaran.slice(5)) {
    return `Periksa tanggal periode ${tahunAjaran} di Pengaturan: semester Genap harus dimulai sesudah semester Ganjil dan selesai di tahun ${tahunAjaran.slice(5)}.`;
  }
  return isoTanggalWIB(now) > genap.selesai ? null : `Tahun ajaran ${tahunAjaran} belum berakhir (selesai ${tanggalPendek(genap.selesai)}).`;
}
