import { describe, expect, it } from 'vitest';
import { alasanTolakSusulan, barisTerakhir, type BarisSusulan } from '@/lib/aturanSusulan';
import type { PeriodeTersimpan } from '@/lib/aturanPeriode';

const baris = (o: Partial<BarisSusulan> & { pesertaId: number }): BarisSusulan => ({
  siswaId: 1,
  kelasId: 10,
  kehadiran: 'TIDAK_HADIR',
  jamKumpul: null,
  ...o,
});

const genap: PeriodeTersimpan = { id: 2, tahunAjaran: '2026/2027', semester: 'GENAP', mulai: '2027-01-04', selesai: '2027-06-30' };
const ganjil: PeriodeTersimpan = { id: 1, tahunAjaran: '2026/2027', semester: 'GANJIL', mulai: '2026-07-13', selesai: '2026-12-19' };
const daftar = [ganjil, genap];
const periodeInduk = { tahunAjaran: '2026/2027', semester: 'GENAP' } as const;

describe('barisTerakhir', () => {
  it('memilih baris dengan id peserta terbesar (keikutsertaan paling baru)', () => {
    const a = baris({ pesertaId: 1 });
    const b = baris({ pesertaId: 2, kehadiran: 'BELUM' });
    expect(barisTerakhir([a, b])?.pesertaId).toBe(2);
    expect(barisTerakhir([b, a])?.pesertaId).toBe(2);
    expect(barisTerakhir([])).toBeNull();
  });
});

describe('alasanTolakSusulan (SUS-03)', () => {
  const aktif = { status: 'AKTIF' } as const;

  it('menerima siswa aktif yang terakhir Tidak hadir dan belum mengumpulkan', () => {
    expect(alasanTolakSusulan({ siswa: aktif, keluarga: [baris({ pesertaId: 1 })], kumpulSetara: [], periodeInduk, daftarPeriode: daftar })).toBeNull();
  });
  it('menolak siswa yang bukan peserta keluarga sesi', () => {
    expect(alasanTolakSusulan({ siswa: aktif, keluarga: [], kumpulSetara: [], periodeInduk, daftarPeriode: daftar })).toBe('BUKAN_PESERTA');
  });
  it('menolak siswa nonaktif', () => {
    for (const status of ['PINDAH', 'KELUAR', 'LULUS'] as const) {
      expect(alasanTolakSusulan({ siswa: { status }, keluarga: [baris({ pesertaId: 1 })], kumpulSetara: [], periodeInduk, daftarPeriode: daftar })).toBe('NONAKTIF');
    }
  });
  it('menolak siswa yang sudah mengumpulkan di keluarga sesi yang sama', () => {
    const keluarga = [baris({ pesertaId: 1 }), baris({ pesertaId: 2, kehadiran: 'HADIR', jamKumpul: new Date() })];
    expect(alasanTolakSusulan({ siswa: aktif, keluarga, kumpulSetara: [], periodeInduk, daftarPeriode: daftar })).toBe('SUDAH_KUMPUL');
  });
  it('menolak siswa yang baris terakhirnya bukan Tidak hadir (mis. sudah dijadwalkan susulan lain)', () => {
    const keluarga = [baris({ pesertaId: 1 }), baris({ pesertaId: 2, kehadiran: 'BELUM' })];
    expect(alasanTolakSusulan({ siswa: aktif, keluarga, kumpulSetara: [], periodeInduk, daftarPeriode: daftar })).toBe('BELUM_TIDAK_HADIR');
  });
  it('menolak bila mengumpulkan sesi setara di periode yang sama', () => {
    const kumpulSetara = [new Date('2027-02-10T00:00:00Z')];
    expect(alasanTolakSusulan({ siswa: aktif, keluarga: [baris({ pesertaId: 1 })], kumpulSetara, periodeInduk, daftarPeriode: daftar })).toBe('SUDAH_KUMPUL');
  });
  it('PTS Ganjil tidak menghalangi susulan PTS Genap', () => {
    const kumpulSetara = [new Date('2026-10-10T00:00:00Z')];
    expect(alasanTolakSusulan({ siswa: aktif, keluarga: [baris({ pesertaId: 1 })], kumpulSetara, periodeInduk, daftarPeriode: daftar })).toBeNull();
  });
});
