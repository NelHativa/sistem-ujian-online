import { sudahDijawab } from '@/lib/penilaian';
import type { JawabanSiswa, SoalSiswa } from '@/lib/tipeUjian';

// P3-20: tipe data murni dipindah ke `src/lib/tipeUjian.ts`; di-re-export di sini agar impor komponen yang ada tetap jalan.
export type { IsiJawaban, JawabanSiswa, OpsiSiswa, SoalSiswa } from '@/lib/tipeUjian';

/** P3-24: aturannya sama dengan `sudahDijawab()` di penilaian, supaya hitungan "belum dijawab" di layar siswa sama dengan Pantau dan rekap. */
export function terjawab(s: SoalSiswa, j?: JawabanSiswa) {
  return j != null && sudahDijawab(s.tipe, j.isi);
}

export const HURUF = ['A', 'B', 'C', 'D', 'E', 'F'];

export const INSTRUKSI_HITUNGAN =
  'Kerjakan langkah dan rumus di kertas yang disediakan. Tuliskan jawaban akhir di kolom ini.';
