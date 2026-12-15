import { describe, expect, it } from 'vitest';
import { acakDeterministik } from '../src/lib/acak';
import { bacaAngkaDesimal, isianAngka } from '../src/lib/format';
import { validasiPasswordBaru } from '../src/lib/password';
import { cekBenar, gantiPoinEsai, hitungNilai, skorSoal, validasiNilaiAkhir, validasiPoinEsai } from '../src/lib/penilaian';
import { batasKumpul, batasSelesaiUntukTutup, bukaMasuk, faseSesi, statusKehadiran, toleransiSesi } from '../src/lib/waktu';

const M = 60_000;
const t = { toleransiEditMenit: 1, toleransiKumpulMenit: 15 };
const mulai = new Date('2026-11-28T08:00:00+07:00');
const selesai = new Date('2026-11-28T09:30:00+07:00');
const sesi = { mulai, selesai };

describe('aturan waktu (WAKTU)', () => {
  it('mengikuti tabel fase PRD 5.6', () => {
    expect(faseSesi(sesi, t, new Date(mulai.getTime() - 1))).toBe('BELUM_MULAI');
    expect(faseSesi(sesi, t, mulai)).toBe('BERLANGSUNG');
    expect(faseSesi(sesi, t, new Date(selesai.getTime() + 30_000))).toBe('TOLERANSI_EDIT');
    expect(faseSesi(sesi, t, new Date(selesai.getTime() + 2 * M))).toBe('TOLERANSI_KUMPUL');
    expect(faseSesi(sesi, t, new Date(selesai.getTime() + 15 * M))).toBe('DITUTUP');
  });
  it('kehadiran: hadir sampai batas, lewat batas terlambat', () => {
    expect(statusKehadiran(mulai, 10, new Date(mulai.getTime() + 10 * M))).toBe('HADIR');
    expect(statusKehadiran(mulai, 10, new Date(mulai.getTime() + 10 * M + 1000))).toBe('TERLAMBAT');
  });
  it('kehadiran ruang tunggu (ABS-01): batas 0, masuk sebelum/tepat/sesudah jam mulai, dan tanpa ruang tunggu', () => {
    const telat = (ms: number) => new Date(mulai.getTime() + ms);
    // Batas 0 tanpa ruang tunggu: tepat jam mulai HADIR, sedetik lewat TERLAMBAT (aturan lama).
    expect(statusKehadiran(mulai, 0, mulai)).toBe('HADIR');
    expect(statusKehadiran(mulai, 0, telat(1000))).toBe('TERLAMBAT');
    expect(statusKehadiran(mulai, 0, telat(1000), null)).toBe('TERLAMBAT');
    expect(statusKehadiran(mulai, 0, telat(1000), undefined)).toBe('TERLAMBAT');
    // Sudah di ruang tunggu sebelum atau tepat jam mulai: HADIR walau mulai baru tiba setelahnya, termasuk lewat batas.
    expect(statusKehadiran(mulai, 0, telat(3000), telat(-2 * M))).toBe('HADIR');
    expect(statusKehadiran(mulai, 0, telat(3000), mulai)).toBe('HADIR');
    expect(statusKehadiran(mulai, 10, telat(10 * M + 1000), telat(-1000))).toBe('HADIR');
    // Ruang tunggu sesudah jam mulai tidak dihitung: kembali ke aturan batas terlambat.
    expect(statusKehadiran(mulai, 0, telat(3000), telat(1))).toBe('TERLAMBAT');
    expect(statusKehadiran(mulai, 10, telat(5 * M), telat(1000))).toBe('HADIR');
    expect(statusKehadiran(mulai, 10, telat(10 * M + 1000), telat(1000))).toBe('TERLAMBAT');
  });
});

describe('penyapuan sesi oleh penjadwal (WAKTU-03)', () => {
  const now = new Date('2026-11-28T10:00:00+07:00');
  it('batas selesai memakai toleransi kumpul, bukan toleransi edit', () => {
    expect(batasSelesaiUntukTutup(now, t).getTime()).toBe(now.getTime() - 15 * M);
    expect(batasSelesaiUntukTutup(now, { toleransiEditMenit: 1, toleransiKumpulMenit: 3 }).getTime()).toBe(now.getTime() - 3 * M);
  });
  it('sesi ditutup tepat saat batas kumpul tercapai, belum sebelumnya', () => {
    const t3 = { toleransiEditMenit: 1, toleransiKumpulMenit: 3 };
    const batas = batasSelesaiUntukTutup(now, t3);
    expect(batasKumpul(batas, t3).getTime() <= now.getTime()).toBe(true);
    expect(batasKumpul(new Date(batas.getTime() + 1), t3).getTime() > now.getTime()).toBe(true);
  });
});

describe('penilaian (NILAI)', () => {
  const soal = [
    { id: 1, nomor: 1, tipe: 'PG', bobot: 1, opsi: [{ id: 11, benar: true }, { id: 12, benar: false }] },
    { id: 2, nomor: 2, tipe: 'PGK', bobot: 2, opsi: [{ id: 21, benar: true }, { id: 22, benar: true }, { id: 23, benar: false }] },
    { id: 3, nomor: 3, tipe: 'ESAI', bobot: 2, opsi: [] },
  ];
  it('PGK hanya benar bila seluruh pilihan tepat', () => {
    expect(cekBenar(soal[1], [21, 22])).toBe(true);
    expect(cekBenar(soal[1], [21])).toBe(false);
    expect(cekBenar(soal[1], [21, 22, 23])).toBe(false);
  });
  it('nilai saran = pembulatan(poin ÷ total bobot × 100)', () => {
    const h = hitungNilai(soal, new Map<number, unknown>([[1, 11], [2, [22, 21]], [3, 'x']]), { '3': 1 }, { pgkParsial: false });
    expect(h.skorObjektif).toBe(3);
    expect(h.nilaiSaran).toBe(80);
  });
  it('Nilai Akhir menolak 85,5 dan 101', () => {
    expect(validasiNilaiAkhir('85,5').ok).toBe(false);
    expect(validasiNilaiAkhir('85.5').ok).toBe(false);
    expect(validasiNilaiAkhir('101').ok).toBe(false);
    expect(validasiNilaiAkhir('85')).toEqual({ ok: true, nilai: 85 });
  });
});

describe('skor sebagian PGK', () => {
  // 5 opsi, 3 kunci (31, 32, 33), bobot 3.
  const pgk = { id: 9, nomor: 1, tipe: 'PGK', bobot: 3, opsi: [31, 32, 33, 34, 35].map((id) => ({ id, benar: id <= 33 })) };
  const pg = { id: 10, nomor: 2, tipe: 'PG', bobot: 1, opsi: [{ id: 41, benar: true }, { id: 42, benar: false }] };
  const parsial = { pgkParsial: true };
  const semuaAtauNol = { pgkParsial: false };

  it('bobot × (benar dipilih − salah dipilih) ÷ jumlah kunci, minimal 0', () => {
    expect(skorSoal(pgk, [31, 32, 33], parsial)).toBe(3);
    expect(skorSoal(pgk, [31, 32], parsial)).toBe(2);
    expect(skorSoal(pgk, [31, 32, 34], parsial)).toBe(1);
    expect(skorSoal(pgk, [31, 34, 35], parsial)).toBe(0);
    expect(skorSoal(pgk, [34], parsial)).toBe(0);
    expect(skorSoal(pgk, [], parsial)).toBe(0);
    expect(skorSoal(pgk, null, parsial)).toBe(0);
  });

  it('mencentang semua opsi tidak pernah mendapat poin penuh', () => {
    expect(skorSoal(pgk, [31, 32, 33, 34, 35], parsial)).toBe(1);
  });

  it('pilihan kembar dihitung sekali', () => {
    expect(skorSoal(pgk, [31, 31, 32], parsial)).toBe(2);
  });

  it('tanpa skor sebagian, PGK tetap semua-atau-nol', () => {
    expect(skorSoal(pgk, [31, 32], semuaAtauNol)).toBe(0);
    expect(skorSoal(pgk, [33, 32, 31], semuaAtauNol)).toBe(3);
  });

  it('PG dan esai tidak terpengaruh', () => {
    expect(skorSoal(pg, 41, parsial)).toBe(1);
    expect(skorSoal(pg, 42, parsial)).toBe(0);
    expect(skorSoal({ id: 11, nomor: 3, tipe: 'ESAI', bobot: 2, opsi: [] }, 'teks', parsial)).toBeNull();
  });

  it('nilai saran memakai skor sebagian', () => {
    const jawab = new Map<number, unknown>([[9, [31, 32]], [10, 41]]);
    expect(hitungNilai([pgk, pg], jawab, {}, parsial)).toMatchObject({ skorObjektif: 3, totalObjektif: 4, nilaiSaran: 75 });
    expect(hitungNilai([pgk, pg], jawab, {}, semuaAtauNol)).toMatchObject({ skorObjektif: 1, nilaiSaran: 25 });
  });

  it('skor objektif pecahan dibulatkan 2 desimal', () => {
    const h = hitungNilai([{ ...pgk, bobot: 1 }], new Map<number, unknown>([[9, [31]]]), {}, parsial);
    expect(h.skorObjektif).toBe(0.33);
    expect(h.nilaiSaran).toBe(33);
  });
});

describe('koreksi esai per nomor', () => {
  it('mengganti poin satu soal tanpa menyentuh soal lain', () => {
    expect(gantiPoinEsai({ '7': 2, '8': 1 }, 8, 3)).toEqual({ poinEsai: { '7': 2, '8': 3 }, lama: 1 });
  });

  it('null mengosongkan poin (belum dinilai); siswa yang belum punya baris Nilai dianggap {}', () => {
    expect(gantiPoinEsai({ '7': 2, '8': 1 }, 8, null)).toEqual({ poinEsai: { '7': 2 }, lama: 1 });
    expect(gantiPoinEsai(undefined, 5, 1.5)).toEqual({ poinEsai: { '5': 1.5 }, lama: null });
  });

  it('kolom Json yang bukan objek dianggap {}, sama seperti rekap membacanya', () => {
    expect(gantiPoinEsai('{"7":2}', 5, 1)).toEqual({ poinEsai: { '5': 1 }, lama: null });
    expect(gantiPoinEsai([4, 2], 5, 1)).toEqual({ poinEsai: { '5': 1 }, lama: null });
    expect(gantiPoinEsai(null, 5, 1)).toEqual({ poinEsai: { '5': 1 }, lama: null });
  });

  it('poin harus angka 0..bobot (desimal boleh); null = belum dinilai', () => {
    expect(validasiPoinEsai(null, 4)).toEqual({ ok: true, poin: null });
    expect(validasiPoinEsai(2.5, 4)).toEqual({ ok: true, poin: 2.5 });
    expect(validasiPoinEsai(0, 4).ok).toBe(true);
    expect(validasiPoinEsai(4.5, 4).ok).toBe(false);
    expect(validasiPoinEsai(-1, 4).ok).toBe(false);
    expect(validasiPoinEsai('2', 4).ok).toBe(false);
    expect(validasiPoinEsai(Number.NaN, 4).ok).toBe(false);
    expect(validasiPoinEsai(undefined, 4).ok).toBe(false);
  });
});

describe('isian angka desimal guru', () => {
  it('koma dan titik desimal sama-sama diterima', () => {
    expect(bacaAngkaDesimal('1,5')).toBe(1.5);
    expect(bacaAngkaDesimal('1.5')).toBe(1.5);
    expect(bacaAngkaDesimal(' 2 ')).toBe(2);
    expect(bacaAngkaDesimal('')).toBeNull();
  });

  it('isian rusak menjadi NaN, bukan 0 atau angka lain', () => {
    for (const t of ['1,2,3', '1.', ',5', '1..5', '-1', 'abc']) expect(bacaAngkaDesimal(t)).toBeNaN();
  });

  it('nilai awal kolom tidak dibulatkan, jadi menyimpan ulang tidak mengubah nilai', () => {
    expect(isianAngka(1.5)).toBe('1,5');
    expect(isianAngka(2)).toBe('2');
    expect(bacaAngkaDesimal(isianAngka(1.234))).toBe(1.234);
  });
});

describe('pengacakan opsi (SOAL-10)', () => {
  it('sama untuk seed yang sama, berbeda antar siswa', () => {
    const o = [1, 2, 3, 4, 5];
    expect(acakDeterministik(o, 42, 7)).toEqual(acakDeterministik(o, 42, 7));
    const hasil = new Set(Array.from({ length: 10 }, (_, i) => acakDeterministik(o, i * 1000 + 1, 7).join()));
    expect(hasil.size).toBeGreaterThan(3);
  });
});

describe('password baru', () => {
  it('siswa cukup minimal 8 karakter, tanpa syarat campuran huruf/angka', () => {
    expect(validasiPasswordBaru('1234567', 'SISWA')).not.toBeNull();
    expect(validasiPasswordBaru('', 'SISWA')).not.toBeNull();
    expect(validasiPasswordBaru('12345678', 'SISWA')).toBeNull();
    expect(validasiPasswordBaru('abcdefgh', 'SISWA')).toBeNull();
    expect(validasiPasswordBaru('ab cd ef', 'SISWA')).toBeNull();
  });
  it('guru minimal 10 karakter dan admin minimal 12 karakter', () => {
    expect(validasiPasswordBaru('123456789', 'GURU')).not.toBeNull();
    expect(validasiPasswordBaru('1234567890', 'GURU')).toBeNull();
    expect(validasiPasswordBaru('12345678901', 'ADMIN')).not.toBeNull();
    expect(validasiPasswordBaru('123456789012', 'ADMIN')).toBeNull();
  });
});

describe('toleransi per sesi (WAKTU-05)', () => {
  it('toleransi kumpul mengikuti sesi, toleransi edit tetap global', () => {
    expect(toleransiSesi({ toleransiKumpulMenit: 3 }, { toleransiEditMenit: 1 })).toEqual({ toleransiEditMenit: 1, toleransiKumpulMenit: 3 });
  });
  it('toleransi edit dipotong agar tidak melebihi toleransi kumpul sesi', () => {
    expect(toleransiSesi({ toleransiKumpulMenit: 3 }, { toleransiEditMenit: 5 })).toEqual({ toleransiEditMenit: 3, toleransiKumpulMenit: 3 });
  });
  it('ruang tunggu dibuka masukAwalMenit sebelum jam mulai', () => {
    expect(bukaMasuk({ mulai, masukAwalMenit: 3 }).getTime()).toBe(mulai.getTime() - 3 * M);
  });
  it('dengan toleransi kumpul 3 menit, sesi ditutup tepat 3 menit setelah jam selesai', () => {
    const tSesi = toleransiSesi({ toleransiKumpulMenit: 3 }, { toleransiEditMenit: 1 });
    expect(faseSesi(sesi, tSesi, new Date(selesai.getTime() + 2 * M))).toBe('TOLERANSI_KUMPUL');
    expect(faseSesi(sesi, tSesi, new Date(selesai.getTime() + 3 * M))).toBe('DITUTUP');
  });
});
