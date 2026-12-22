import { describe, expect, it } from 'vitest';
import { BATAS_AKUN, BATAS_IP, kunciAkun, kunciIp, statusBatas } from '../src/lib/batasLogin';
import { menitTunggu } from '../src/lib/satuanWaktu';
import type { PercobaanLogin } from '../src/lib/batasLogin';

const MENIT = 60_000;
const kini = new Date('2026-12-09T08:00:00Z');
const lalu = (menit: number) => new Date(kini.getTime() - menit * MENIT);
const gagal = (menit: number): PercobaanLogin => ({ berhasil: false, waktu: lalu(menit) });
const berhasil = (menit: number): PercobaanLogin => ({ berhasil: true, waktu: lalu(menit) });

describe('statusBatas', () => {
  it('4 kali gagal belum terkunci', () => {
    expect(statusBatas([gagal(4), gagal(3), gagal(2), gagal(1)], kini, BATAS_AKUN).terkunci).toBe(false);
  });

  it('5 kali gagal terkunci, sisa sampai gagal tertua keluar dari jendela 15 menit', () => {
    const status = statusBatas([gagal(10), gagal(9), gagal(8), gagal(7), gagal(6)], kini, BATAS_AKUN);
    expect(status).toEqual({ terkunci: true, sisaDetik: 5 * 60 });
  });

  it('sisa dihitung dari gagal ke-(n - maks + 1) bila gagal lebih banyak dari batas', () => {
    // 7 gagal, maks 5: hitungan turun di bawah 5 saat gagal ke-3 (12 menit lalu) keluar jendela, yaitu 3 menit lagi.
    const status = statusBatas([gagal(14), gagal(13), gagal(12), gagal(11), gagal(10), gagal(9), gagal(8)], kini, BATAS_AKUN);
    expect(status).toEqual({ terkunci: true, sisaDetik: 3 * 60 });
  });

  it('gagal di luar jendela 15 menit tidak dihitung', () => {
    const status = statusBatas([gagal(30), gagal(20), gagal(4), gagal(3), gagal(2), gagal(1)], kini, BATAS_AKUN);
    expect(status.terkunci).toBe(false);
  });

  it('gagal sebelum berhasil terakhir tidak dihitung', () => {
    const riwayat = [gagal(9), gagal(8), gagal(7), gagal(6), gagal(5), berhasil(4), gagal(3), gagal(2)];
    expect(statusBatas(riwayat, kini, BATAS_AKUN).terkunci).toBe(false);
  });

  it('lima gagal setelah berhasil terakhir tetap mengunci', () => {
    const riwayat = [berhasil(9), gagal(5), gagal(4), gagal(3), gagal(2), gagal(1)];
    expect(statusBatas(riwayat, kini, BATAS_AKUN).terkunci).toBe(true);
  });

  it('batas IP berbeda dari batas akun: 5 gagal mengunci akun tetapi belum mengunci IP', () => {
    const lima = [gagal(5), gagal(4), gagal(3), gagal(2), gagal(1)];
    expect(statusBatas(lima, kini, BATAS_AKUN).terkunci).toBe(true);
    expect(statusBatas(lima, kini, BATAS_IP).terkunci).toBe(false);
  });

  it('batas IP terkunci pada 100 kali gagal, belum pada 99', () => {
    const gagalDetik = (n: number): PercobaanLogin[] => Array.from({ length: n }, (_, i) => ({ berhasil: false, waktu: new Date(kini.getTime() - (i + 1) * 1000) }));
    expect(statusBatas(gagalDetik(99), kini, BATAS_IP).terkunci).toBe(false);
    expect(statusBatas(gagalDetik(100), kini, BATAS_IP).terkunci).toBe(true);
  });
});

describe('kunci percobaan', () => {
  it('NISN dan NIS satu siswa berbagi kunci karena keduanya memakai id akun yang sama', () => {
    expect(kunciAkun('SISWA', '0012345', 7)).toBe(kunciAkun('SISWA', '12345', 7));
  });

  it('akun yang ditemukan dikunci dengan id akun, tidak bergantung pada id yang diketik', () => {
    expect(kunciAkun('SISWA', 'apa-saja', 7)).toBe('akun:SISWA:#7');
  });

  it('akun yang tidak ditemukan dikunci dengan id yang diketik, tidak peka huruf besar/kecil', () => {
    expect(kunciAkun('SISWA', 'AbC123', null)).toBe(kunciAkun('SISWA', 'abc123', null));
    expect(kunciAkun('SISWA', '1234', null)).not.toBe(kunciAkun('SISWA', '1235', null));
  });

  it('id yang diketik tidak bertabrakan dengan kunci akun yang ditemukan', () => {
    expect(kunciAkun('SISWA', '7', null)).not.toBe(kunciAkun('SISWA', '7', 7));
  });

  it('peran berbeda memakai kunci berbeda', () => {
    expect(kunciAkun('SISWA', '1234', null)).not.toBe(kunciAkun('GURU', '1234', null));
    expect(kunciAkun('GURU', '1234', 7)).not.toBe(kunciAkun('SISWA', '1234', 7));
  });

  it('gagal lewat NISN dan NIS campuran dihitung bersama dan mengunci siswa yang sama', () => {
    const kunciSiswa = kunciAkun('SISWA', '12345', 7);
    const percobaan = [
      { kunci: kunciAkun('SISWA', '0012345', 7), berhasil: false, waktu: lalu(5) },
      { kunci: kunciAkun('SISWA', '12345', 7), berhasil: false, waktu: lalu(4) },
      { kunci: kunciAkun('SISWA', '0012345', 7), berhasil: false, waktu: lalu(3) },
      { kunci: kunciAkun('SISWA', '12345', 7), berhasil: false, waktu: lalu(2) },
      { kunci: kunciAkun('SISWA', '0012345', 7), berhasil: false, waktu: lalu(1) },
      { kunci: kunciAkun('SISWA', 'orang-lain', 9), berhasil: false, waktu: lalu(1) },
    ];
    expect(statusBatas(percobaan.filter((p) => p.kunci === kunciSiswa), kini, BATAS_AKUN).terkunci).toBe(true);
  });

  it('kunci IP kosong bila alamat klien tidak ada', () => {
    expect(kunciIp(null)).toBeNull();
    expect(kunciIp('203.0.113.5')).toBe('ip:203.0.113.5');
  });
});

describe('menitTunggu', () => {
  it('dibulatkan ke atas, minimal 1 menit', () => {
    expect(menitTunggu(300)).toBe(5);
    expect(menitTunggu(301)).toBe(6);
    expect(menitTunggu(1)).toBe(1);
    expect(menitTunggu(0)).toBe(1);
  });
});
