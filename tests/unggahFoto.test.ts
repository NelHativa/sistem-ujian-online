import { describe, expect, it } from 'vitest';
import {
  bacaDurasiUnggah,
  batasUnggahFoto,
  bolehKeluarTanpaFoto,
  deteksiJenisLampiran,
  deteksiPngJpeg,
  durasiUnggahEfektif,
  rapikanNamaAsli,
  statusUnggah,
} from '../src/lib/unggahFoto';

const selesai = new Date('2026-12-10T03:00:00Z'); // 10:00 WIB
const menit = (m: number) => new Date(selesai.getTime() + m * 60_000);

describe('jendela unggah foto hitungan (Jo #2)', () => {
  it('batas = jam selesai + N menit', () => {
    expect(batasUnggahFoto(selesai, 15).toISOString()).toBe('2026-12-10T03:15:00.000Z');
  });

  it('durasi efektif: sesi menimpa default global', () => {
    expect(durasiUnggahEfektif(null, 15)).toEqual({ menit: 15, bawaan: true });
    expect(durasiUnggahEfektif(30, 15)).toEqual({ menit: 30, bawaan: false });
  });

  it('belum kumpul selalu BELUM_SELESAI, bahkan setelah batas', () => {
    expect(statusUnggah({ jamKumpul: null, selesai, menit: 15, now: menit(-10) })).toBe('BELUM_SELESAI');
    expect(statusUnggah({ jamKumpul: null, selesai, menit: 15, now: menit(20) })).toBe('BELUM_SELESAI');
  });

  it('sudah kumpul: terbuka sebelum jam selesai dan sampai sebelum batas', () => {
    expect(statusUnggah({ jamKumpul: menit(-30), selesai, menit: 15, now: menit(-29) })).toBe('TERBUKA');
    expect(statusUnggah({ jamKumpul: menit(-30), selesai, menit: 15, now: new Date(menit(15).getTime() - 1) })).toBe('TERBUKA');
  });

  it('tepat di batas atau sesudahnya ditutup', () => {
    expect(statusUnggah({ jamKumpul: menit(-30), selesai, menit: 15, now: menit(15) })).toBe('DITUTUP');
    expect(statusUnggah({ jamKumpul: menit(-30), selesai, menit: 15, now: menit(40) })).toBe('DITUTUP');
  });

  it('dipaksa kumpul setelah batas (menit ke-16) langsung ditutup', () => {
    expect(statusUnggah({ jamKumpul: menit(16), selesai, menit: 15, now: menit(16) })).toBe('DITUTUP');
  });
});

describe('deteksi jenis lampiran dari signature', () => {
  const bytes = (...b: number[]) => new Uint8Array([...b, 0, 0, 0, 0]);

  it('mengenali PNG, JPEG, dan PDF', () => {
    expect(deteksiJenisLampiran(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toEqual({ mime: 'image/png', ekstensi: 'png' });
    expect(deteksiJenisLampiran(bytes(0xff, 0xd8, 0xff, 0xe0))).toEqual({ mime: 'image/jpeg', ekstensi: 'jpg' });
    expect(deteksiJenisLampiran(new TextEncoder().encode('%PDF-1.7\n'))).toEqual({ mime: 'application/pdf', ekstensi: 'pdf' });
  });

  it('mengenali HEIC/HEIF dari iPhone lewat kotak ftyp', () => {
    const ftyp = (brand: string) => new Uint8Array([0, 0, 0, 0x18, ...new TextEncoder().encode('ftyp' + brand), 0, 0, 0, 0]);
    expect(deteksiJenisLampiran(ftyp('heic'))).toEqual({ mime: 'image/heic', ekstensi: 'heic' });
    expect(deteksiJenisLampiran(ftyp('mif1'))).toEqual({ mime: 'image/heic', ekstensi: 'heic' });
    expect(deteksiJenisLampiran(ftyp('isom'))).toBeNull(); // video MP4, bukan foto
  });

  it('menolak file lain dan file terlalu pendek', () => {
    expect(deteksiJenisLampiran(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    expect(deteksiJenisLampiran(new TextEncoder().encode('GIF89a'))).toBeNull();
    expect(deteksiJenisLampiran(new Uint8Array([0x89, 0x50]))).toBeNull();
    expect(deteksiJenisLampiran(new Uint8Array([]))).toBeNull();
  });

  it('deteksiPngJpeg hanya meloloskan PNG/JPEG dan menerima Buffer (P3-35)', () => {
    expect(deteksiPngJpeg(Buffer.from(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)))).toEqual({ mime: 'image/png', ekstensi: 'png' });
    expect(deteksiPngJpeg(Buffer.from(bytes(0xff, 0xd8, 0xff, 0xdb)))).toEqual({ mime: 'image/jpeg', ekstensi: 'jpg' });
    expect(deteksiPngJpeg(new TextEncoder().encode('%PDF-1.7\n'))).toBeNull();
    expect(deteksiPngJpeg(new Uint8Array([0, 0, 0, 0x18, ...new TextEncoder().encode('ftypheic')]))).toBeNull();
    expect(deteksiPngJpeg(new Uint8Array([0xff, 0xd8]))).toBeNull();
    expect(deteksiPngJpeg(new Uint8Array([]))).toBeNull();
  });
});

describe('isian durasi per sesi', () => {
  it('null berarti kembali ke default', () => {
    expect(bacaDurasiUnggah(null)).toEqual({ valid: true, menit: null });
  });

  it('hanya bilangan bulat 1–120', () => {
    expect(bacaDurasiUnggah(1)).toEqual({ valid: true, menit: 1 });
    expect(bacaDurasiUnggah(120)).toEqual({ valid: true, menit: 120 });
    for (const salah of [0, 121, 2.5, -3, '15', undefined, NaN, true]) expect(bacaDurasiUnggah(salah).valid).toBe(false);
  });
});

describe('nama asli lampiran', () => {
  it('membuang folder dan karakter kontrol', () => {
    expect(rapikanNamaAsli('../../etc/passwd')).toBe('passwd');
    expect(rapikanNamaAsli('C:\\Users\\siswa\\foto 1.jpg')).toBe('foto 1.jpg');
    expect(rapikanNamaAsli('a\u0000b\nc.png')).toBe('abc.png');
    expect(rapikanNamaAsli('')).toBe('lembar-hitungan');
    expect(rapikanNamaAsli('x'.repeat(300))).toHaveLength(120);
  });
});

describe('aturan keluar ke beranda sebelum unggah foto (Saran #5)', () => {
  const batas = Date.parse('2026-12-10T03:15:00Z');
  const sebelum = batas - 60_000;
  const sesudah = batas + 1;
  const tanpaFoto = { perlu: true, status: 'TERBUKA' as const, jumlahLampiran: 0, sekarang: sebelum, batas };

  it('wajib unggah bila paket minta foto, jendela terbuka, dan belum ada file', () => {
    expect(bolehKeluarTanpaFoto(tanpaFoto)).toBe(false);
  });

  it('boleh keluar begitu sudah ada satu file', () => {
    expect(bolehKeluarTanpaFoto({ ...tanpaFoto, jumlahLampiran: 1 })).toBe(true);
  });

  it('boleh keluar bila paket tidak meminta foto', () => {
    expect(bolehKeluarTanpaFoto({ ...tanpaFoto, perlu: false })).toBe(true);
  });

  it('boleh keluar bila status belum kumpul atau sudah ditutup', () => {
    expect(bolehKeluarTanpaFoto({ ...tanpaFoto, status: 'BELUM_SELESAI' })).toBe(true);
    expect(bolehKeluarTanpaFoto({ ...tanpaFoto, status: 'DITUTUP' })).toBe(true);
  });

  it('boleh keluar begitu jam (sekarang) mencapai batas, walau status di data masih TERBUKA', () => {
    expect(bolehKeluarTanpaFoto({ ...tanpaFoto, sekarang: sesudah, batas })).toBe(true);
    expect(bolehKeluarTanpaFoto({ ...tanpaFoto, sekarang: batas - 1, batas })).toBe(false);
  });
});
