import { describe, expect, it } from 'vitest';
import type { PeriodeTersimpan } from '../src/lib/aturanPeriode';
import { alasanTolakPurge, teksKonfirmasiPurge } from '../src/lib/aturanPurge';

const TA = '2101/2102';
const GANJIL: PeriodeTersimpan = { id: 1, tahunAjaran: TA, semester: 'GANJIL', mulai: '2101-07-01', selesai: '2101-12-31' };
const GENAP: PeriodeTersimpan = { id: 2, tahunAjaran: TA, semester: 'GENAP', mulai: '2102-01-01', selesai: '2102-06-30' };
const BERIKUT: PeriodeTersimpan = { id: 3, tahunAjaran: '2102/2103', semester: 'GANJIL', mulai: '2102-07-01', selesai: '2102-12-31' };
const DAFTAR = [GANJIL, GENAP, BERIKUT];

describe('kapan tahun ajaran boleh dipurge', () => {
  it('baru boleh sehari setelah periode terakhirnya selesai, menurut tanggal WIB', () => {
    // 30 Juni 2102 23.59 WIB = 16.59 UTC; satu menit kemudian sudah 1 Juli WIB walau UTC masih 30 Juni.
    expect(alasanTolakPurge(TA, DAFTAR, new Date('2102-06-30T16:59:00Z'))).toMatch(/belum berakhir/);
    expect(alasanTolakPurge(TA, DAFTAR, new Date('2102-06-30T17:00:00Z'))).toBeNull();
  });

  it('ditolak bila semester Genap belum diatur, karena akhir tahunnya tidak diketahui', () => {
    expect(alasanTolakPurge(TA, [GANJIL, BERIKUT], new Date('2110-01-01T00:00:00Z'))).toMatch(/Genap .* belum diatur/);
    expect(alasanTolakPurge('2099/2100', DAFTAR, new Date('2110-01-01T00:00:00Z'))).toMatch(/belum diatur/);
  });

  it('tanggal periode yang salah ketik ditolak, walau hari ini sudah jauh sesudahnya', () => {
    const nanti = new Date('2110-01-01T00:00:00Z');
    // Genap diketik di tahun pertama: tampak sudah selesai setahun lebih awal.
    expect(alasanTolakPurge(TA, [{ ...GANJIL, mulai: '2101-07-01' }, { ...GENAP, mulai: '2101-01-01', selesai: '2101-06-30' }], nanti)).toMatch(/Periksa tanggal/);
    expect(alasanTolakPurge(TA, [{ ...GENAP, mulai: '2101-01-01', selesai: '2101-06-30' }], nanti)).toMatch(/Periksa tanggal/);
    // Genap selesai di tahun ketiga.
    expect(alasanTolakPurge(TA, [GANJIL, { ...GENAP, selesai: '2103-06-30' }], nanti)).toMatch(/Periksa tanggal/);
    // Genap mendahului Ganjil.
    expect(alasanTolakPurge(TA, [{ ...GANJIL, mulai: '2102-07-01', selesai: '2102-08-31' }, GENAP], nanti)).toMatch(/Periksa tanggal/);
    expect(alasanTolakPurge(TA, [GENAP], nanti)).toBeNull();
  });

  it('teks konfirmasi menyebut tahunnya', () => expect(teksKonfirmasiPurge(TA)).toBe('HAPUS 2101/2102'));
});
