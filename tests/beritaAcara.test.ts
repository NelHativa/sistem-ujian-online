import { describe, expect, it } from 'vitest';
import { alasanTolakFinal, alasanTolakSimpan, parseRekap, rekapKehadiran } from '../src/lib/beritaAcara';

const p = (nama: string, kehadiran: string, pelanggaran = 0, masuk = kehadiran === 'HADIR' || kehadiran === 'TERLAMBAT') => ({
  nama,
  kelas: 'XI IPA 1',
  noUrut: 1,
  kehadiran,
  jamMasuk: masuk ? new Date() : null,
  pelanggaran,
});

describe('berita acara pengawas', () => {
  it('rekap kehadiran menghitung tiap status dan mendaftar yang tidak hadir', () => {
    const r = rekapKehadiran([p('Andi', 'HADIR', 3), p('Siti', 'HADIR'), p('Rizky', 'TERLAMBAT', 1), p('Oka', 'TIDAK_HADIR'), p('Budi', 'BELUM')]);
    expect(r).toMatchObject({ terdaftar: 5, hadir: 2, terlambat: 1, tidakHadir: 1, belumMasuk: 1, pelanggar: 1 });
    expect(r.daftarTidakHadir.map((s) => s.nama)).toEqual(['Oka']);
  });

  it('hanya boleh difinalkan setelah sesi ditutup, dan sekali saja', () => {
    for (const fase of ['BELUM_MULAI', 'BERLANGSUNG', 'TOLERANSI_EDIT', 'TOLERANSI_KUMPUL'] as const) {
      expect(alasanTolakFinal(fase, 'DRAF')).not.toBeNull();
    }
    expect(alasanTolakFinal('DITUTUP', 'DRAF')).toBeNull();
    expect(alasanTolakFinal('DITUTUP', 'FINAL')).not.toBeNull();
  });

  it('draf terkunci setelah final', () => {
    expect(alasanTolakSimpan('DRAF')).toBeNull();
    expect(alasanTolakSimpan('FINAL')).not.toBeNull();
  });

  it('rekap tersimpan yang rusak dibaca sebagai rekap kosong', () => {
    expect(parseRekap(null).terdaftar).toBe(0);
    expect(parseRekap('bukan objek').terdaftar).toBe(0);
    expect(parseRekap({ hadir: 4 }).hadir).toBe(4);
  });
});
