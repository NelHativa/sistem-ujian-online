import type { PeranAdmin, StatusSiswa } from '@prisma/client';

// Konstanta data master yang juga dipakai komponen klien. Jangan impor modul yang menyentuh database dari sini.

export const DAFTAR_STATUS_SISWA: StatusSiswa[] = ['AKTIF', 'PINDAH', 'KELUAR', 'LULUS'];

export const LABEL_STATUS_SISWA: Record<StatusSiswa, string> = {
  AKTIF: 'Aktif',
  PINDAH: 'Pindah',
  KELUAR: 'Keluar',
  LULUS: 'Lulus',
};

export const TINGKAT_KELAS = ['X', 'XI', 'XII'] as const;
export type TingkatKelas = (typeof TINGKAT_KELAS)[number];

export function esStatusSiswa(teks: string): teks is StatusSiswa {
  return DAFTAR_STATUS_SISWA.some((s) => s === teks);
}

/** Sebutan admin di kanan atas halaman admin (Saran #12): "Admin Utama", atau nama grupnya, mis. "Admin Angkatan XI". */
export function sebutanAdmin(peran: PeranAdmin, namaGrup: string[]) {
  return peran === 'UTAMA' ? 'Admin Utama' : `Admin ${namaGrup.join(', ')}`.trim();
}

export const JENIS_NOMOR_GURU = ['NUPTK', 'NRG', 'NPK', 'INTERNAL'] as const;
export type JenisNomorGuru = (typeof JENIS_NOMOR_GURU)[number];

export function esJenisNomorGuru(teks: string): teks is JenisNomorGuru {
  return JENIS_NOMOR_GURU.some((j) => j === teks);
}

/** Rentang tahun lahir guru. Dipakai server untuk validasi dan klien untuk batas input tanggal. */
export const TAHUN_LAHIR_GURU = { dari: 1940, sampai: 2008 } as const;

/** YYYYMMDD dari server diubah ke YYYY-MM-DD untuk input date. */
export function tanggalIso(ymd: string) {
  return `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;
}

/** Batas id per permintaan ke `GET /api/admin/siswa/password`. Klien memecah daftar siswa dalam kelompok sebesar ini. */
export const MAKS_ID_PASSWORD = 50;
