import { describe, expect, it } from 'vitest';
import { susunGarisSesi } from '../src/lib/garisSesi';

// Kolom "Sesi terjadwal" di beranda guru: setiap sesi satu titik, dan jam hanya tertulis di bawah sesi terdekat.
const sesi = (id: number, mulai: string, selesai = false) => ({ id, mulai: new Date(`${mulai}:00+07:00`), ditutupAt: selesai ? new Date(`${mulai}:00+07:00`) : null });
const terdekat = (s: Parameters<typeof susunGarisSesi>[0]) => susunGarisSesi(s).titik.find((t) => t.terdekat)?.id;

describe('susunGarisSesi', () => {
  it('menulis hari, jam, dan keterangan lengkap dalam WIB', () => {
    // 22 Des 00:30 WIB masih tanggal 21 di UTC.
    const [t] = susunGarisSesi([sesi(1, '2026-12-22T00:30')]).titik;
    expect(t).toMatchObject({ hari: '22', bulan: 'Des', jam: '00:30', keterangan: '22 Des 2026 00:30' });
  });

  it('mengurutkan sesi menurut jam mulai', () => {
    const { titik } = susunGarisSesi([sesi(3, '2026-12-22T09:09'), sesi(1, '2026-12-08T20:59', true), sesi(2, '2026-12-18T03:10', true)]);
    expect(titik.map((t) => [t.id, t.hari])).toEqual([[1, '08'], [2, '18'], [3, '22']]);
  });

  it('sesi terdekat adalah sesi pertama yang belum ditutup', () => {
    expect(terdekat([sesi(1, '2026-12-08T07:30', true), sesi(2, '2026-12-18T07:30'), sesi(3, '2026-12-22T07:30')])).toBe(2);
  });

  it('sesi terdekat adalah sesi terakhir bila semuanya sudah ditutup', () => {
    expect(terdekat([sesi(1, '2026-12-08T07:30', true), sesi(2, '2026-12-18T07:30', true)])).toBe(2);
  });

  it('menandai sesi yang sudah ditutup, juga di keterangannya', () => {
    const { titik } = susunGarisSesi([sesi(1, '2026-12-08T07:30', true), sesi(2, '2026-12-18T07:30')]);
    expect(titik.map((t) => [t.selesai, t.keterangan])).toEqual([
      [true, '08 Des 2026 07:30, selesai'],
      [false, '18 Des 2026 07:30'],
    ]);
  });

  it('menulis nama bulan hanya di titik terakhir setiap bulan', () => {
    const { titik } = susunGarisSesi([sesi(1, '2026-11-28T07:30', true), sesi(2, '2026-12-08T07:30'), sesi(3, '2026-12-22T07:30'), sesi(4, '2027-01-05T07:30')]);
    expect(titik.map((t) => t.bulan)).toEqual(['Nov', null, 'Des', 'Jan']);
  });

  it('membedakan bulan yang sama di tahun yang berbeda', () => {
    const { titik } = susunGarisSesi([sesi(1, '2026-12-08T07:30', true), sesi(2, '2027-12-08T07:30')]);
    expect(titik.map((t) => t.bulan)).toEqual(['Des', 'Des']);
  });

  it('menampilkan paling banyak lima titik mulai dari sesi terdekat dan menghitung sisanya', () => {
    const delapan = Array.from({ length: 8 }, (_, i) => sesi(i + 1, `2026-12-${10 + i}T07:30`, i < 2));
    const g = susunGarisSesi(delapan);
    expect(g.titik.map((t) => t.id)).toEqual([3, 4, 5, 6, 7]);
    expect([g.sebelum, g.sesudah]).toEqual([2, 1]);
  });

  it('tetap mengisi lima titik bila sesi terdekat ada di ujung', () => {
    const delapan = Array.from({ length: 8 }, (_, i) => sesi(i + 1, `2026-12-${10 + i}T07:30`, true));
    const g = susunGarisSesi(delapan);
    expect(g.titik.map((t) => t.id)).toEqual([4, 5, 6, 7, 8]);
    expect([g.sebelum, g.sesudah]).toEqual([3, 0]);
  });

  it('kosong bila paket belum dijadwalkan', () => {
    expect(susunGarisSesi([])).toEqual({ sebelum: 0, titik: [], sesudah: 0 });
  });
});
