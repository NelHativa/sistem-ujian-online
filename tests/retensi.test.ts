import { describe, expect, it } from 'vitest';
import { KODE_LOG } from '@/lib/labelAktivitas';
import {
  KODE_RIWAYAT_NILAI,
  SELA_PEMELIHARAAN_MS,
  alasanTolakFoto,
  alasanTolakLog,
  alasanTolakSesiLog,
  berkasYatimBolehDihapus,
  fotoBolehDihapus,
  gambarBolehDihapus,
  logBolehDihapus,
  namaGambarUnggahan,
  perluPemeliharaan,
  sesiLoginBolehDihapus,
} from '@/lib/retensi';

// P3-08: aturan retensi log (7 hari setelah nilai dikunci) dan pembersihan admin (14 hari). Batasnya diuji tepat di garisnya.
const HARI = 86_400_000;
const now = new Date('2026-12-18T05:00:00Z');
const lalu = (ms: number) => new Date(now.getTime() - ms);

describe('retensi log siswa (7 hari setelah nilai dikunci)', () => {
  it('boleh tepat 7 hari setelah kunci, belum boleh 1 ms sebelumnya', () => {
    expect(logBolehDihapus(lalu(7 * HARI), now)).toBe(true);
    expect(logBolehDihapus(lalu(7 * HARI - 1), now)).toBe(false);
    expect(logBolehDihapus(lalu(30 * HARI), now)).toBe(true);
  });

  it('kunci yang dibuka (null) membatalkan, dan kunci ulang memulai hitungan dari awal', () => {
    expect(logBolehDihapus(null, now)).toBe(false);
    // Kunci ulang kemarin: nilaiDikunciAt yang tersimpan adalah jam kunci terakhir, jadi belum boleh walau kunci pertama sudah lama.
    expect(logBolehDihapus(lalu(HARI), now)).toBe(false);
  });

  it('riwayat nilai dan kunci nilai dikecualikan, dan semua kode nilai di KODE_LOG ikut dikecualikan', () => {
    expect([...KODE_RIWAYAT_NILAI].sort()).toEqual(['KUNCI_NILAI_DIBUKA', 'NILAI_DIKUNCI', 'NILAI_DIUBAH', 'POIN_ESAI_DIUBAH']);
    for (const kode of KODE_RIWAYAT_NILAI) expect(KODE_LOG[kode], kode).toBeDefined();
    // Kode nilai baru di KODE_LOG wajib diputuskan: masuk riwayat (dikecualikan) atau tidak.
    const kodeNilai = Object.keys(KODE_LOG).filter((k) => /NILAI|ESAI/.test(k));
    expect(kodeNilai.sort()).toEqual([...KODE_RIWAYAT_NILAI].sort());
    expect(KODE_RIWAYAT_NILAI).not.toContain('KELUAR_TAB');
  });

  it('alasan per kelas untuk aksi per sesi', () => {
    expect(alasanTolakLog(lalu(7 * HARI), now)).toBeNull();
    expect(alasanTolakLog(null, now)).toBe('nilai belum dikunci');
    expect(alasanTolakLog(lalu(2 * HARI), now)).toMatch(/^baru 2 hari sejak nilai dikunci/);
  });
});

describe('foto hitungan (14 hari setelah semua kelas dikunci dan semua sesi keluarganya ditutup)', () => {
  const tutup = [lalu(30 * HARI)];
  it('boleh tepat 14 hari, belum boleh 1 ms sebelumnya', () => {
    expect(fotoBolehDihapus([lalu(14 * HARI)], tutup, now)).toBe(true);
    expect(fotoBolehDihapus([lalu(14 * HARI - 1)], tutup, now)).toBe(false);
  });

  it('semua kelas harus dikunci, dan sesi yang belum ditutup menahan', () => {
    expect(fotoBolehDihapus([lalu(20 * HARI), null], tutup, now)).toBe(false);
    expect(fotoBolehDihapus([lalu(20 * HARI), lalu(13 * HARI)], tutup, now)).toBe(false);
    expect(fotoBolehDihapus([lalu(20 * HARI), lalu(15 * HARI)], tutup, now)).toBe(true);
    expect(fotoBolehDihapus([lalu(20 * HARI)], [...tutup, null], now)).toBe(false);
    expect(fotoBolehDihapus([], tutup, now)).toBe(false);
  });

  it('susulan yang ditutup setelah nilai dikunci: 14 hari dihitung dari jam tutup terakhir di keluarganya', () => {
    // Nilai dikunci 20 hari lalu, susulan ditutup 10 hari lalu: fotonya belum dinilai lama, jadi belum boleh.
    expect(fotoBolehDihapus([lalu(20 * HARI)], [lalu(25 * HARI), lalu(10 * HARI)], now)).toBe(false);
    expect(alasanTolakFoto([lalu(20 * HARI)], [lalu(25 * HARI), lalu(10 * HARI)], now)).toMatch(/^belum 14 hari .*ditutup.*\(baru 10 hari\)/);
    expect(fotoBolehDihapus([lalu(20 * HARI)], [lalu(25 * HARI), lalu(14 * HARI)], now)).toBe(true);
    expect(fotoBolehDihapus([lalu(20 * HARI)], [lalu(25 * HARI), lalu(14 * HARI - 1)], now)).toBe(false);
  });

  it('alasan menyebut penghalangnya', () => {
    expect(alasanTolakFoto([lalu(20 * HARI)], tutup, now)).toBeNull();
    expect(alasanTolakFoto([lalu(20 * HARI), null], tutup, now)).toBe('ada kelas yang nilainya belum dikunci');
    expect(alasanTolakFoto([lalu(3 * HARI)], tutup, now)).toMatch(/^belum 14 hari/);
    expect(alasanTolakFoto([lalu(20 * HARI)], [...tutup, null], now)).toBe('ada sesi susulan yang belum ditutup');
    expect(alasanTolakFoto([], tutup, now)).toBe('sesi tidak punya kelas');
  });

  it('file yatim (sesinya sudah tidak ada atau rinciannya dipurge) hanya bila umurnya lebih dari 14 hari', () => {
    expect(berkasYatimBolehDihapus(lalu(14 * HARI + 1), now)).toBe(true);
    expect(berkasYatimBolehDihapus(lalu(14 * HARI), now)).toBe(false);
  });
});

describe('retensi log per sesi: hanya sesi yang ditutup sebelum nilai dikunci', () => {
  const kunci = lalu(10 * HARI);
  it('sesi yang ditutup sebelum atau tepat saat kunci ikut; yang belum ditutup atau ditutup sesudahnya dilewati', () => {
    expect(alasanTolakSesiLog(lalu(11 * HARI), kunci)).toBeNull();
    expect(alasanTolakSesiLog(kunci, kunci)).toBeNull();
    expect(alasanTolakSesiLog(null, kunci)).toBe('sesi belum ditutup');
    expect(alasanTolakSesiLog(new Date(kunci.getTime() + 1), kunci)).toBe('sesi ditutup setelah nilai dikunci (kunci ulang nilainya dulu)');
  });
});

describe('gambar soal dan sesi login (lebih dari 14 hari)', () => {
  it('gambar: lebih dari 14 hari, bukan tepat 14 hari', () => {
    expect(gambarBolehDihapus(lalu(14 * HARI + 1), now)).toBe(true);
    expect(gambarBolehDihapus(lalu(14 * HARI), now)).toBe(false);
  });

  it('sesi login: lastSeen lebih dari 14 hari lalu', () => {
    expect(sesiLoginBolehDihapus(lalu(14 * HARI + 1), now)).toBe(true);
    expect(sesiLoginBolehDihapus(lalu(14 * HARI), now)).toBe(false);
  });

  it('hanya nama buatan route unggah yang boleh dibersihkan', () => {
    expect(namaGambarUnggahan('g12-1796908996452-510ca2ca.jpg')).toBe(true);
    expect(namaGambarUnggahan('g3-1796908996452-510ca2ca.png')).toBe(true);
    for (const nama of ['sel-hewan.svg', 'jaring-makanan.svg', 'g12-1796908996452-510ca2ca.svg', 'g12-1796908996452-510CA2CA.jpg', '../g1-1-aaaaaaaa.jpg',
      'lampiran', 'g1-1-aaaaaaaa.jpg/x', 'x-g1-1-aaaaaaaa.jpg', '.gitkeep', 'g-1-aaaaaaaa.jpg']) {
      expect(namaGambarUnggahan(nama), nama).toBe(false);
    }
  });
});

describe('jeda pemeliharaan penjadwal', () => {
  it('jalan pertama kali, lalu paling sering sekali per jam', () => {
    expect(SELA_PEMELIHARAAN_MS).toBe(3_600_000);
    expect(perluPemeliharaan(null, now)).toBe(true);
    expect(perluPemeliharaan(now.getTime() - SELA_PEMELIHARAAN_MS + 1, now)).toBe(false);
    expect(perluPemeliharaan(now.getTime() - SELA_PEMELIHARAAN_MS, now)).toBe(true);
  });
});
