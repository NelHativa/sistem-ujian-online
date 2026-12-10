/**
 * P3-20: tipe data murni ujian siswa, dipakai bersama route server (`api/ujian/**`) dan komponen klien.
 * Dipindah dari `src/components/ujian/tipe.ts` supaya route server tidak mengimpor dari folder komponen.
 * `src/components/ujian/tipe.ts` me-re-export tipe ini, jadi impor lama di komponen tetap jalan.
 */

export type OpsiSiswa = { id: number; teks: string };
export type SoalSiswa = {
  id: number;
  /** Nomor tampil di perangkat siswa (urutan setelah diacak, Jo #1). */
  nomor: number;
  /** Nomor soal di paket. Tidak ada di pratinjau guru, yang memakai urutan paket apa adanya. */
  nomorAsli?: number;
  tipe: 'PG' | 'PGK' | 'BS' | 'ESAI' | string;
  teks: string;
  gambar: string[];
  hitungan: boolean;
  opsi: OpsiSiswa[];
};
export type IsiJawaban = number | number[] | string | null;
export type JawabanSiswa = { isi: IsiJawaban; ragu: boolean };
