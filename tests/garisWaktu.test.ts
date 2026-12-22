import { describe, expect, it } from 'vitest';
import { susunGarisWaktu } from '../src/lib/garisWaktu';

// Garis waktu di panel Pantau (admin dan guru pengawas). Hanya tampilan: fase dan batas waktu tetap diputuskan server.
const JADWAL = {
  bukaMasuk: '2026-12-21T07:27:00+07:00',
  mulai: '2026-12-21T07:30:00+07:00',
  selesai: '2026-12-21T09:00:00+07:00',
  batasEdit: '2026-12-21T09:01:00+07:00',
  batasKumpul: '2026-12-21T09:03:00+07:00',
};
const pukul = (jam: string) => Date.parse(`2026-12-21T${jam}+07:00`);
const kunci = (j: Partial<typeof JADWAL>) => susunGarisWaktu({ ...JADWAL, ...j }, pukul('08:00:00'), false).map((t) => t.kunci);

describe('susunGarisWaktu', () => {
  it('menyusun lima titik berurutan dengan label dan jamnya', () => {
    const titik = susunGarisWaktu(JADWAL, pukul('08:00:00'), false);
    expect(titik.map((t) => [t.label, t.waktu])).toEqual([
      ['Ruang tunggu', JADWAL.bukaMasuk],
      ['Mulai', JADWAL.mulai],
      ['Selesai', JADWAL.selesai],
      ['Jawaban dikunci', JADWAL.batasEdit],
      ['Paksa kumpul', JADWAL.batasKumpul],
    ]);
  });

  it('tidak menampilkan dua titik pada jam yang sama', () => {
    expect(kunci({ bukaMasuk: JADWAL.mulai })).toEqual(['MULAI', 'SELESAI', 'DIKUNCI', 'PAKSA_KUMPUL']);
    expect(kunci({ batasEdit: JADWAL.selesai })).toEqual(['RUANG_TUNGGU', 'MULAI', 'SELESAI', 'PAKSA_KUMPUL']);
    expect(kunci({ batasEdit: JADWAL.batasKumpul })).toEqual(['RUANG_TUNGGU', 'MULAI', 'SELESAI', 'PAKSA_KUMPUL']);
  });

  it('kosong sebelum titik pertama', () => {
    const titik = susunGarisWaktu(JADWAL, pukul('07:00:00'), false);
    expect(titik.every((t) => !t.lewat && t.isi === 0)).toBe(true);
  });

  it('mengisi ruas yang sudah lewat dan sebagian ruas yang sedang berjalan', () => {
    const titik = susunGarisWaktu(JADWAL, pukul('08:15:00'), false);
    expect(titik.map((t) => t.lewat)).toEqual([true, true, false, false, false]);
    expect(titik.map((t) => t.isi)).toEqual([1, 0.5, 0, 0, 0]);
  });

  it('titik dianggap lewat tepat pada jamnya', () => {
    const titik = susunGarisWaktu(JADWAL, pukul('09:00:00'), false);
    expect(titik.map((t) => t.lewat)).toEqual([true, true, true, false, false]);
    expect(titik.map((t) => t.isi)).toEqual([1, 1, 0, 0, 0]);
  });

  it('terisi penuh setelah sesi ditutup, walaupun jam perangkat tertinggal', () => {
    for (const jam of ['09:02:00', '23:00:00']) {
      const titik = susunGarisWaktu(JADWAL, pukul(jam), true);
      expect(titik.every((t) => t.lewat)).toBe(true);
      expect(titik.map((t) => t.isi)).toEqual([1, 1, 1, 1, 0]);
    }
  });
});
