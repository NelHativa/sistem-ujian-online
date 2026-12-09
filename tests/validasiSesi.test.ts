import { describe, expect, it } from 'vitest';
import { GalatApi } from '../src/lib/guruApi';
import { bilanganUnik, periksaJadwal, waktuWIB } from '../src/lib/validasiSesi';

/** Galat yang dilempar fungsi; gagal bila fungsi tidak melempar apa pun. */
function galatDari(fn: () => unknown) {
  try {
    fn();
  } catch (e) {
    return e;
  }
  throw new Error('Fungsi seharusnya melempar galat.');
}

const WIB = (tanggal: string, jam: string) => waktuWIB(tanggal, jam);

describe('waktuWIB (SESI-01)', () => {
  it.each([
    ['2026-02-31', '07:00'],
    ['2026-02-29', '07:00'],
    ['2026-13-01', '07:00'],
    ['2026-00-10', '07:00'],
  ])('tanggal mustahil %s ditolak', (tanggal, jam) => {
    expect(galatDari(() => WIB(tanggal, jam))).toMatchObject({ status: 400, pesan: 'Tanggal atau jam tidak valid.' });
  });

  it.each([
    ['2026-12-09', '24:00'],
    ['2026-12-09', '25:00'],
    ['2026-12-09', '07:60'],
    ['2026-12-09', '7:30'],
  ])('jam %s pada %s ditolak', (tanggal, jam) => {
    expect(galatDari(() => WIB(tanggal, jam))).toBeInstanceOf(GalatApi);
  });

  it('input valid menjadi instan UTC yang benar', () => {
    expect(WIB('2026-12-09', '07:30').toISOString()).toBe('2026-12-09T00:30:00.000Z');
  });

  it('tengah malam WIB jatuh di hari sebelumnya dalam UTC', () => {
    expect(WIB('2026-12-09', '00:00').toISOString()).toBe('2026-12-08T17:00:00.000Z');
  });

  it('23:59 pada tahun kabisat diterima', () => {
    expect(WIB('2028-02-29', '23:59').toISOString()).toBe('2028-02-29T16:59:00.000Z');
  });
});

describe('periksaJadwal (SESI-01)', () => {
  const mulai = WIB('2026-12-09', '07:00');
  const selesai = WIB('2026-12-09', '09:00');

  it('selesai sebelum atau sama dengan mulai ditolak', () => {
    const sebelum = WIB('2026-12-09', '06:00');
    expect(galatDari(() => periksaJadwal(mulai, sebelum, WIB('2026-12-01', '00:00')))).toMatchObject({
      status: 400,
      pesan: 'Jam selesai harus setelah jam mulai.',
    });
    expect(galatDari(() => periksaJadwal(mulai, mulai, WIB('2026-12-01', '00:00')))).toMatchObject({ pesan: 'Jam selesai harus setelah jam mulai.' });
  });

  it('selesai yang sudah lewat ditolak', () => {
    expect(galatDari(() => periksaJadwal(mulai, selesai, WIB('2026-12-09', '09:00')))).toMatchObject({
      status: 400,
      pesan: 'Jam selesai sudah lewat. Periksa kembali tanggal dan jam sesi.',
    });
    expect(galatDari(() => periksaJadwal(mulai, selesai, WIB('2026-12-10', '08:00')))).toMatchObject({ pesan: 'Jam selesai sudah lewat. Periksa kembali tanggal dan jam sesi.' });
  });

  it('sesi yang sedang berlangsung diterima', () => {
    expect(() => periksaJadwal(mulai, selesai, WIB('2026-12-09', '08:00'))).not.toThrow();
  });

  it('sesi yang belum mulai diterima', () => {
    expect(() => periksaJadwal(mulai, selesai, WIB('2026-12-09', '06:00'))).not.toThrow();
  });
});

describe('bilanganUnik', () => {
  it('membuang duplikat, non-bilangan bulat, null, dan nilai tidak positif', () => {
    expect(bilanganUnik([3, '3', 2, 2.5, 'abc', null, -1, 0, 3])).toEqual([3, 2]);
  });

  it('input bukan daftar menghasilkan daftar kosong', () => {
    expect(bilanganUnik('5')).toEqual([]);
    expect(bilanganUnik(undefined)).toEqual([]);
  });
});
