import { describe, expect, it } from 'vitest';
import { GalatApi } from '../src/lib/galatApi';
import { bacaBatasTerlambat, bacaRuang, bilanganUnik, peringatanToleransiEdit, periksaJadwal, periksaSatuGrup, waktuWIB } from '../src/lib/validasiSesi';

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

describe('bilanganUnik dan id di luar int4', () => {
  it('membuang id yang tidak muat di kolom int4', () => {
    expect(bilanganUnik([1, 2147483647, 2147483648, 99999999999, 0, -1, 1.5, 'x', 1])).toEqual([1, 2147483647]);
  });
});

describe('periksaSatuGrup', () => {
  it('menerima kelas dari satu grup, termasuk daftar kosong', () => {
    expect(() => periksaSatuGrup([{ grupId: 1 }, { grupId: 1 }])).not.toThrow();
    expect(() => periksaSatuGrup([])).not.toThrow();
  });
  it('menolak 400 kelas dari lebih dari satu grup', () => {
    expect(galatDari(() => periksaSatuGrup([{ grupId: 1 }, { grupId: 2 }]))).toMatchObject({ status: 400 });
  });
});

describe('bacaBatasTerlambat (P3-12)', () => {
  it('memakai bawaan Pengaturan bila isian kosong atau bukan angka', () => {
    expect(bacaBatasTerlambat(undefined, 25)).toBe(25);
    expect(bacaBatasTerlambat(null, 25)).toBe(25);
    expect(bacaBatasTerlambat('abc', 25)).toBe(25);
  });
  it('menghormati isian admin, dibatasi 0 sampai 120 dan dibulatkan', () => {
    expect(bacaBatasTerlambat(0, 25)).toBe(0);
    expect(bacaBatasTerlambat('15', 25)).toBe(15);
    expect(bacaBatasTerlambat(999, 25)).toBe(120);
    expect(bacaBatasTerlambat(-5, 25)).toBe(0);
    expect(bacaBatasTerlambat(7.6, 25)).toBe(8);
  });
});

describe('bacaRuang (Raka #12)', () => {
  it('memangkas spasi, mengosongkan menjadi null, dan menolak lebih dari 60 huruf', () => {
    expect(bacaRuang('  Lab 2 ')).toBe('Lab 2');
    expect(bacaRuang('   ')).toBeNull();
    expect(bacaRuang(undefined)).toBeNull();
    expect(bacaRuang(null)).toBeNull();
    expect(bacaRuang('x'.repeat(60))).toBe('x'.repeat(60));
    expect(() => bacaRuang('x'.repeat(61))).toThrow(GalatApi);
    expect(() => bacaRuang(7)).toThrow(GalatApi);
  });
});

describe('peringatanToleransiEdit (WAKTU-05)', () => {
  it('memperingatkan bila ada sesi terbuka yang toleransi kumpulnya tidak melebihi toleransi edit baru', () => {
    expect(peringatanToleransiEdit(0, 10)).toBeNull();
    expect(peringatanToleransiEdit(2, 10)).toBe(
      'Perhatian: 2 sesi yang belum ditutup punya toleransi kumpul 10 menit atau kurang. Di sesi itu jawaban langsung dikumpulkan otomatis begitu toleransi edit habis, tanpa masa "hanya kumpul". Naikkan toleransi kumpulnya di halaman Pantau.',
    );
  });
});
