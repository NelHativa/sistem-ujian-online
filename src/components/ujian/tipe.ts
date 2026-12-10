import type { JawabanSiswa, SoalSiswa } from '@/lib/tipeUjian';

// P3-20: tipe data murni dipindah ke `src/lib/tipeUjian.ts`; di-re-export di sini agar impor komponen yang ada tetap jalan.
export type { IsiJawaban, JawabanSiswa, OpsiSiswa, SoalSiswa } from '@/lib/tipeUjian';

export function terjawab(s: SoalSiswa, j?: JawabanSiswa) {
  if (!j || j.isi == null) return false;
  if (s.tipe === 'PGK') return Array.isArray(j.isi) && j.isi.length > 0;
  if (s.tipe === 'ESAI') return typeof j.isi === 'string' && j.isi.trim().length > 0;
  return typeof j.isi === 'number';
}

export const HURUF = ['A', 'B', 'C', 'D', 'E', 'F'];

export const INSTRUKSI_HITUNGAN =
  'Kerjakan langkah dan rumus di kertas yang disediakan. Tuliskan jawaban akhir di kolom ini.';
