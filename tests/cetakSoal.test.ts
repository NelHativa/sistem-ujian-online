import { describe, expect, it } from 'vitest';
import { alasanTolakCetakSoal, kunciSoal, urlGambarSoal } from '../src/lib/cetakSoal';

const DITUTUP = new Date('2026-12-10T10:00:00Z');

// Saran #2: soal boleh diekspor ke PDF hanya bila paket Final dan semua sesi ujian yang memakainya sudah ditutup.
describe('alasanTolakCetakSoal', () => {
  it('menolak paket Draf', () => {
    expect(alasanTolakCetakSoal({ status: 'DRAF', sesi: [{ ditutupAt: DITUTUP }] })).toMatch(/Draf/);
  });

  it('menolak paket Final yang belum dipakai di sesi mana pun', () => {
    expect(alasanTolakCetakSoal({ status: 'FINAL', sesi: [] })).toMatch(/belum dipakai/);
  });

  it('menolak bila masih ada sesi yang belum ditutup, dan menyebut jumlahnya', () => {
    const alasan = alasanTolakCetakSoal({ status: 'FINAL', sesi: [{ ditutupAt: DITUTUP }, { ditutupAt: null }, { ditutupAt: null }] });
    expect(alasan).toMatch(/2 sesi/);
  });

  it('mengizinkan paket Final yang semua sesinya sudah ditutup', () => {
    expect(alasanTolakCetakSoal({ status: 'FINAL', sesi: [{ ditutupAt: DITUTUP }, { ditutupAt: DITUTUP }] })).toBeNull();
  });
});

describe('kunciSoal', () => {
  const opsi = (...benar: boolean[]) => benar.map((b, i) => ({ teks: `Opsi ${i + 1}`, benar: b }));

  it('PG: huruf opsi yang benar', () => {
    expect(kunciSoal({ tipe: 'PG', opsi: opsi(false, true, false, false) })).toBe('B');
  });

  it('PGK: semua huruf opsi yang benar, urut', () => {
    expect(kunciSoal({ tipe: 'PGK', opsi: opsi(true, false, true, false, true) })).toBe('A, C, E');
  });

  it('BS: teks opsi yang benar', () => {
    expect(kunciSoal({ tipe: 'BS', opsi: [{ teks: 'Benar', benar: false }, { teks: 'Salah', benar: true }] })).toBe('Salah');
  });

  it('ESAI: tidak punya kunci opsi', () => {
    expect(kunciSoal({ tipe: 'ESAI', opsi: [] })).toBeNull();
  });
});

describe('urlGambarSoal', () => {
  it('menunjuk ke /api/gambar dengan nama ter-encode', () => {
    expect(urlGambarSoal('g3-sel hewan.png')).toBe('/api/gambar/g3-sel%20hewan.png');
  });
});
