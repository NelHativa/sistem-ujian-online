import type { Pengaturan } from './settings';

/** Setelan yang diisi Admin Utama di kartu Pengaturan. */
export type IsianPengaturan = Pick<Pengaturan, 'toleransiEditMenit' | 'durasiUnggahFotoMenit' | 'suaraSirine' | 'gantiPasswordAktif' | 'judulLogin'>;

/**
 * Isian yang berbeda dari nilai tersimpan. `POST /api/admin/pengaturan` menyimpan isian satu per satu, jadi mengirim yang tidak berubah
 * hanya menambah isi log dan memunculkan peringatan toleransi yang tidak perlu.
 */
export function pengaturanBerubah(tersimpan: IsianPengaturan, kini: IsianPengaturan): Partial<IsianPengaturan> {
  return Object.fromEntries(Object.entries(kini).filter(([kunci, nilai]) => nilai !== tersimpan[kunci as keyof IsianPengaturan]));
}
