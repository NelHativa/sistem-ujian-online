import { describe, expect, it } from 'vitest';
import { analisisButir, kategoriDayaBeda, kategoriKesukaran, ukuranKelompok, type PesertaAnalisis } from '../src/lib/analisisButir';

// S1 PG (kunci A), S2 PG (kunci B, dirancang berdaya beda negatif), S3 ESAI bobot 4, S4 BS (kunci Benar).
const soal = [
  { id: 1, nomor: 1, tipe: 'PG', teks: 'S1', bobot: 1, opsi: [{ id: 11, teks: 'a', benar: true }, { id: 12, teks: 'b', benar: false }, { id: 13, teks: 'c', benar: false }, { id: 14, teks: 'd', benar: false }] },
  { id: 2, nomor: 2, tipe: 'PG', teks: 'S2', bobot: 1, opsi: [{ id: 21, teks: 'a', benar: false }, { id: 22, teks: 'b', benar: true }, { id: 23, teks: 'c', benar: false }] },
  { id: 3, nomor: 3, tipe: 'ESAI', teks: 'S3', bobot: 4, opsi: [] },
  { id: 4, nomor: 4, tipe: 'BS', teks: 'S4', bobot: 1, opsi: [{ id: 41, teks: 'Benar', benar: true }, { id: 42, teks: 'Salah', benar: false }] },
];
const siswa = (id: number, s1: number | null, s2: number, esai: number | null, s4: number): PesertaAnalisis => ({
  id,
  jawaban: new Map<number, unknown>([[1, s1], [2, s2], [4, s4]]),
  poinEsai: esai == null ? {} : { '3': esai },
});
// Skor total: P1 6, P2 5, P3 4, P4 2, P5 2, P6 1 → atas {1,2,3}, bawah {4,5,6}. Esai P6 belum dinilai.
const peserta = [
  siswa(1, 11, 21, 4, 41),
  siswa(2, 11, 21, 4, 42),
  siswa(3, 11, 23, 3, 42),
  siswa(4, 12, 22, 1, 42),
  siswa(5, 12, 22, 0, 41),
  siswa(6, null, 22, null, 42),
];
const hasil = analisisButir(soal, peserta, { pgkParsial: false });
const butir = (nomor: number) => hasil.butir.find((b) => b.nomor === nomor)!;

describe('analisis butir soal', () => {
  it('kelompok atas/bawah: di bawah 100 siswa dibagi dua, 100 ke atas 27%', () => {
    expect([ukuranKelompok(6), ukuranKelompok(7), ukuranKelompok(3), ukuranKelompok(100), ukuranKelompok(200)]).toEqual([3, 3, 1, 27, 54]);
    expect(hasil).toMatchObject({ n: 6, kelompok: 3, metode: '50%', bisaDayaBeda: true, esaiBelumLengkap: true });
  });

  it('kategori kesukaran dan daya beda mengikuti batas yang dijelaskan di halaman', () => {
    expect([0.29, 0.3, 0.7, 0.71].map(kategoriKesukaran)).toEqual(['Sukar', 'Sedang', 'Sedang', 'Mudah']);
    expect([-0.01, 0, 0.19, 0.2, 0.39, 0.4, 0.69, 0.7].map(kategoriDayaBeda)).toEqual(['Negatif', 'Jelek', 'Jelek', 'Cukup', 'Cukup', 'Baik', 'Baik', 'Baik sekali']);
  });

  it('PG: kesukaran, daya beda, sebaran opsi, jawaban kosong, dan pengecoh yang tidak berfungsi', () => {
    const b = butir(1);
    expect(b).toMatchObject({ kesukaran: 0.5, kategoriKesukaran: 'Sedang', dayaBeda: 1, kategoriDayaBeda: 'Baik sekali', kosong: 1 });
    expect(b.opsi.map((o) => [o.label, o.dipilih, o.atas, o.bawah])).toEqual([
      ['A', 3, 3, 0],
      ['B', 2, 0, 2],
      ['C', 0, 0, 0],
      ['D', 0, 0, 0],
    ]);
    expect(b.catatan).toEqual([{ unsur: 'pengecoh', teks: 'Pengecoh tidak berfungsi (dipilih kurang dari 5% siswa): C, D.' }]);
  });

  it('daya beda negatif ditandai agar kunci dan soal diperiksa', () => {
    expect(butir(2)).toMatchObject({ kesukaran: 0.5, dayaBeda: -1, kategoriDayaBeda: 'Negatif' });
    expect(butir(2).catatan[0]).toEqual({ unsur: 'dayaBeda', teks: expect.stringMatching(/^Daya beda negatif/) });
  });

  it('esai: rata-rata poin ÷ bobot dari jawaban yang sudah dinilai saja', () => {
    // (4 + 4 + 3 + 1 + 0) ÷ 5 ÷ 4 = 0,6; atas (1 + 1 + 0,75) ÷ 3 − bawah (0,25 + 0) ÷ 2 = 0,79
    expect(butir(3)).toMatchObject({ dihitung: 5, kesukaran: 0.6, dayaBeda: 0.79, kategoriDayaBeda: 'Baik sekali', opsi: [] });
    expect(butir(3).catatan).toEqual([{ unsur: null, teks: 'Baru 5 dari 6 jawaban yang dinilai.' }]);
  });

  it('Benar/Salah: label opsi berupa teksnya, dan pengecoh yang mengalahkan kunci ditandai', () => {
    const b = butir(4);
    expect(b).toMatchObject({ kesukaran: 0.33, dayaBeda: 0, kategoriDayaBeda: 'Jelek' });
    expect(b.opsi.map((o) => [o.label, o.dipilih])).toEqual([
      ['Benar', 2],
      ['Salah', 4],
    ]);
    expect(b.catatan).toContainEqual({ unsur: 'pengecoh', teks: 'Pengecoh Salah dipilih lebih banyak daripada kunci. Periksa kunci jawaban.' });
  });

  it('daya beda tidak dihitung bila siswa kurang dari 4', () => {
    const kecil = analisisButir(soal, peserta.slice(0, 3), { pgkParsial: false });
    expect(kecil.bisaDayaBeda).toBe(false);
    expect(kecil.butir.every((b) => b.dayaBeda === null)).toBe(true);
  });

  it('PGK dengan skor sebagian memakai rata-rata poin, bukan benar/salah penuh', () => {
    const pgk = [{ id: 9, nomor: 1, tipe: 'PGK', teks: 'K', bobot: 3, opsi: [91, 92, 93, 94].map((id) => ({ id, teks: String(id), benar: id <= 92 })) }];
    const p = [91, 92, 93, 94].map((id, i) => ({ id: i + 1, jawaban: new Map<number, unknown>([[9, i === 0 ? [91, 92] : [91]]]), poinEsai: {} }));
    // Siswa 1 tepat (1); siswa 2–4 memilih satu dari dua kunci (0,5) → rata-rata 0,625 → 0,63.
    expect(analisisButir(pgk, p, { pgkParsial: true }).butir[0].kesukaran).toBe(0.63);
    expect(analisisButir(pgk, p, { pgkParsial: false }).butir[0].kesukaran).toBe(0.25);
  });
});
