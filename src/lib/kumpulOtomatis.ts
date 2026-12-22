// Keputusan kumpul di perangkat siswa (Saran #4). Modul murni (tanpa React/DOM/prisma), diuji di `tests/kumpulOtomatis.test.ts`.
// Keputusan akhir tetap di server (`src/lib/waktu.ts`); di sini hanya kapan layar memulai kumpul dan kapan harus maju.
import type { RentangJeda } from './jeda';
import type { FaseLokal } from './faseUjian';

/** Saran #4: jeda acak sebelum kumpul otomatis, supaya ratusan perangkat tidak memanggil server pada detik yang sama. */
export const JEDA_KUMPUL_OTOMATIS: RentangJeda = [0, 10_000];

/**
 * Saran #4: kumpul otomatis dimulai begitu waktu edit habis (fase TOLERANSI_KUMPUL), sekali saja per layar,
 * dan hanya bila siswa belum mengumpulkan. Jawaban terkunci pada fase ini, jadi tidak perlu menunggu siswa.
 */
export function harusKumpulOtomatis(fase: FaseLokal, sudahKumpul: boolean, sudahDiminta: boolean): boolean {
  return fase === 'TOLERANSI_KUMPUL' && !sudahKumpul && !sudahDiminta;
}

/**
 * Saran #4: layar soal tidak boleh terus dipakai setelah waktu edit habis. Maju paksa bila ada kumpul yang tertunda di
 * perangkat ini (offline atau dari sesi sebelumnya), atau bila sudah masuk toleransi kumpul. Fase DITUTUP tanpa kumpul
 * tidak termasuk: itu tetap ditangani overlay "Waktu ujian telah berakhir" dan detak (perilaku lama).
 */
export function harusMajuPaksa(fase: FaseLokal, kumpulTertunda: boolean): boolean {
  return kumpulTertunda || fase === 'TOLERANSI_KUMPUL';
}
