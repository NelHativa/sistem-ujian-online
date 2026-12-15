import { describe, expect, it } from 'vitest';
import {
  BATAS_PERCOBAAN_TOKEN,
  hasilTokenSalah,
  KUNCI_TOKEN_MENIT,
  pesanTokenSalah,
  pesanTokenTerkunci,
} from '../src/lib/batasToken';
import { durasiKunciMenit, hitungTerkunciSampai, pelanggaranBerat, perpanjangKunci, sedangTerkunci, waktuKejadian } from '../src/lib/kunciLayar';

const MENIT = 60_000;
const T0 = Date.parse('2026-12-08T08:00:00Z');

describe('durasiKunciMenit (Jo #4)', () => {
  it('pelanggaran ke-1 dan ke-2 dikunci 1 menit, ke-3 dst. 5 menit', () => {
    expect(durasiKunciMenit(1)).toBe(1);
    expect(durasiKunciMenit(2)).toBe(1);
    expect(durasiKunciMenit(3)).toBe(5);
    expect(durasiKunciMenit(4)).toBe(5);
    expect(durasiKunciMenit(10)).toBe(5);
  });

  it('penanda sirine mulai pelanggaran ke-3', () => {
    expect(pelanggaranBerat(2)).toBe(false);
    expect(pelanggaranBerat(3)).toBe(true);
  });
});

describe('hitungTerkunciSampai & perpanjangKunci', () => {
  it('menghitung akhir kunci dari waktu mulai', () => {
    expect(hitungTerkunciSampai(1, T0)).toBe(T0 + MENIT);
    expect(hitungTerkunciSampai(3, T0)).toBe(T0 + 5 * MENIT);
  });

  it('kunci dihitung ulang sejak siswa kembali, sehingga keluar lama tetap dihukum penuh', () => {
    const kunciSaatKeluar = hitungTerkunciSampai(1, T0);
    const kembali = T0 + 3 * MENIT;
    expect(perpanjangKunci(kunciSaatKeluar, 1, kembali)).toBe(kembali + MENIT);
  });

  it('tidak pernah memperpendek kunci yang masih lebih lama', () => {
    const kunciLama = T0 + 10 * MENIT;
    expect(perpanjangKunci(kunciLama, 1, T0)).toBe(kunciLama);
    expect(perpanjangKunci(null, 2, T0)).toBe(T0 + MENIT);
  });

  it('sedangTerkunci hanya benar sebelum batas', () => {
    expect(sedangTerkunci(null, T0)).toBe(false);
    expect(sedangTerkunci(T0 + 1, T0)).toBe(true);
    expect(sedangTerkunci(T0, T0)).toBe(false);
  });
});

describe('waktuKejadian: peristiwa tertahan saat offline (Jo #4)', () => {
  const masuk = 1_000_000;
  const sekarang = masuk + 10 * 60_000;

  it('memakai jam kejadian dari perangkat bila masuk akal', () => {
    expect(waktuKejadian(sekarang - 3 * 60_000, masuk, sekarang)).toBe(sekarang - 3 * 60_000);
  });

  it('dibatasi ke [jam masuk, sekarang]', () => {
    expect(waktuKejadian(masuk - 1, masuk, sekarang)).toBe(masuk);
    expect(waktuKejadian(sekarang + 60_000, masuk, sekarang)).toBe(sekarang);
  });

  it('nilai tidak sah dianggap sekarang (perangkat lama tanpa t)', () => {
    expect(waktuKejadian(undefined, masuk, sekarang)).toBe(sekarang);
    expect(waktuKejadian('123', masuk, sekarang)).toBe(sekarang);
    expect(waktuKejadian(Number.NaN, masuk, sekarang)).toBe(sekarang);
  });

  it('pindah tab 10 detik saat offline, tiba 3 menit kemudian: tidak terkunci lagi', () => {
    const keluar = sekarang - 3 * 60_000;
    const kunciKeluar = hitungTerkunciSampai(1, waktuKejadian(keluar, masuk, sekarang));
    const kunciKembali = perpanjangKunci(kunciKeluar, 1, waktuKejadian(keluar + 10_000, masuk, sekarang));
    expect(sedangTerkunci(kunciKembali, sekarang)).toBe(false);
  });
});

describe('batas percobaan token (Jo #6)', () => {
  it('menyisakan percobaan sampai batas, lalu mengunci 5 menit', () => {
    for (let n = 1; n < BATAS_PERCOBAAN_TOKEN; n++) {
      expect(hasilTokenSalah(n, T0)).toEqual({ terkunci: false, sisaPercobaan: BATAS_PERCOBAAN_TOKEN - n });
    }
    expect(hasilTokenSalah(BATAS_PERCOBAAN_TOKEN, T0)).toEqual({ terkunci: true, terkunciSampai: T0 + KUNCI_TOKEN_MENIT * MENIT });
    // Permintaan bersamaan bisa membuat hitungan melewati batas; tetap terkunci.
    expect(hasilTokenSalah(BATAS_PERCOBAAN_TOKEN + 1, T0).terkunci).toBe(true);
  });

  it('kunci token memakai sedangTerkunci yang sama dengan kunci layar (P3-25)', () => {
    expect(sedangTerkunci(null, T0)).toBe(false);
    expect(sedangTerkunci(T0 + 1000, T0)).toBe(true);
    expect(sedangTerkunci(T0 - 1000, T0)).toBe(false);
    // Kunci yang baru dipasang oleh hasilTokenSalah berlaku sampai tepat KUNCI_TOKEN_MENIT kemudian.
    const hasil = hasilTokenSalah(BATAS_PERCOBAAN_TOKEN, T0);
    if (!hasil.terkunci) throw new Error('seharusnya terkunci');
    expect(sedangTerkunci(hasil.terkunciSampai, T0 + KUNCI_TOKEN_MENIT * MENIT - 1)).toBe(true);
    expect(sedangTerkunci(hasil.terkunciSampai, T0 + KUNCI_TOKEN_MENIT * MENIT)).toBe(false);
  });

  it('pesan menyebut sisa waktu yang dibulatkan ke atas', () => {
    expect(pesanTokenTerkunci(T0 + 5 * MENIT, T0)).toBe('Terlalu banyak percobaan token. Coba lagi dalam 5 menit.');
    expect(pesanTokenTerkunci(T0 + 3 * MENIT + 1000, T0)).toBe('Terlalu banyak percobaan token. Coba lagi dalam 4 menit.');
    expect(pesanTokenTerkunci(T0 + 42_000, T0)).toBe('Terlalu banyak percobaan token. Coba lagi dalam 42 detik.');
    expect(pesanTokenSalah(3)).toContain('Sisa percobaan: 3.');
  });
});
