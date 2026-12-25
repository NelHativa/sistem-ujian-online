import { describe, expect, it } from 'vitest';
import { pengaturanBerubah } from '../src/lib/pengaturanBerubah';

// Kartu Pengaturan memakai satu tombol Simpan. Server menyimpan isian satu per satu, jadi hanya isian yang berubah yang dikirim.
const AWAL = { toleransiEditMenit: 1, durasiUnggahFotoMenit: 15, suaraSirine: false, gantiPasswordAktif: true, judulLogin: 'Ujian Akhir Semester' };

describe('pengaturanBerubah', () => {
  it('kosong bila tidak ada isian yang berubah', () => {
    expect(pengaturanBerubah(AWAL, { ...AWAL })).toEqual({});
  });

  it('hanya memuat isian yang berubah', () => {
    expect(pengaturanBerubah(AWAL, { ...AWAL, toleransiEditMenit: 2 })).toEqual({ toleransiEditMenit: 2 });
    expect(pengaturanBerubah(AWAL, { ...AWAL, durasiUnggahFotoMenit: 20, judulLogin: 'PAS Ganjil' })).toEqual({ durasiUnggahFotoMenit: 20, judulLogin: 'PAS Ganjil' });
  });

  it('memuat perubahan ke 0 dan ke mati', () => {
    expect(pengaturanBerubah(AWAL, { ...AWAL, toleransiEditMenit: 0, gantiPasswordAktif: false })).toEqual({ toleransiEditMenit: 0, gantiPasswordAktif: false });
  });
});
