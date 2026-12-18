import { describe, expect, it } from 'vitest';
import { normalAdmin, normalUsername } from '../src/lib/dataMaster';
import { GalatApi } from '../src/lib/galatApi';
import { KARAKTER_PASSWORD, buatPasswordAcak } from '../src/lib/passwordAcak';

// Raka #9: akun admin per orang. Username satu sumber (setup produksi dan form admin), password acak dibuat server.

const galat = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return e instanceof GalatApi ? e : null;
  }
  return null;
};

describe('buatPasswordAcak', () => {
  it('minimal 14 karakter dan tanpa karakter yang mirip', () => {
    for (let i = 0; i < 200; i++) {
      const p = buatPasswordAcak();
      expect(p.length).toBeGreaterThanOrEqual(14);
      expect(p).not.toMatch(/[0O1lIo]/);
      expect([...p].every((c) => KARAKTER_PASSWORD.includes(c))).toBe(true);
    }
  });

  it('memuat huruf besar, huruf kecil, dan angka, serta tidak berulang', () => {
    const lihat = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const p = buatPasswordAcak();
      expect(p).toMatch(/[A-Z]/);
      expect(p).toMatch(/[a-z]/);
      expect(p).toMatch(/[2-9]/);
      lihat.add(p);
    }
    expect(lihat.size).toBe(200);
  });

  it('menolak panjang di bawah 14', () => {
    expect(() => buatPasswordAcak(13)).toThrow();
  });
});

describe('normalUsername', () => {
  it('merapikan spasi tepi dan mengubah ke huruf kecil', () => {
    expect(normalUsername('  Admin.Utama ')).toBe('admin.utama');
  });

  it.each(['ab', 'a b c', '-abc', '.abc', 'abc!', 'a'.repeat(33), '', 'ÄBC12'])('menolak %j', (u) => {
    expect(galat(() => normalUsername(u))?.status).toBe(400);
  });

  it('menerima batas panjang 3 dan 32', () => {
    expect(normalUsername('abc')).toBe('abc');
    expect(normalUsername('a'.repeat(32))).toHaveLength(32);
  });
});

describe('normalAdmin', () => {
  it('UTAMA tidak menyimpan grup walau dikirim', () => {
    expect(normalAdmin({ nama: 'Budi', peran: 'UTAMA', grupIds: [1, 2] }, false)).toEqual({ nama: 'Budi', peran: 'UTAMA', grupIds: [] });
  });

  it('GRUP wajib minimal satu grup, tanpa duplikat', () => {
    expect(galat(() => normalAdmin({ nama: 'Budi', peran: 'GRUP', grupIds: [] }, false))?.status).toBe(400);
    expect(galat(() => normalAdmin({ nama: 'Budi', peran: 'GRUP' }, false))?.status).toBe(400);
    expect(normalAdmin({ nama: 'Budi', peran: 'GRUP', grupIds: [3, 3, 4] }, false).grupIds).toEqual([3, 4]);
  });

  it('menolak id grup yang bukan bilangan bulat positif, nama pendek, dan peran lain', () => {
    expect(galat(() => normalAdmin({ nama: 'Budi', peran: 'GRUP', grupIds: ['x'] }, false))?.status).toBe(400);
    expect(galat(() => normalAdmin({ nama: 'Budi', peran: 'GRUP', grupIds: [0] }, false))?.status).toBe(400);
    expect(galat(() => normalAdmin({ nama: 'B', peran: 'UTAMA' }, false))?.status).toBe(400);
    expect(galat(() => normalAdmin({ nama: 'Budi', peran: 'SUPER' }, false))?.status).toBe(400);
  });

  it('username wajib hanya saat tambah', () => {
    expect(normalAdmin({ username: 'Budi.A', nama: 'Budi', peran: 'UTAMA' }, true)).toMatchObject({ username: 'budi.a' });
    expect(galat(() => normalAdmin({ nama: 'Budi', peran: 'UTAMA' }, true))?.status).toBe(400);
  });
});

describe('galatGrupHilang', () => {
  it('P2003 (grup terhapus di antara pemeriksaan dan penyimpanan) menjadi 400, galat lain tidak diubah', async () => {
    const { Prisma } = await import('@prisma/client');
    const { galatGrupHilang } = await import('../src/lib/akunAdmin');
    const p2003 = new Prisma.PrismaClientKnownRequestError('fk', { code: 'P2003', clientVersion: 'x' });
    const hasil = galatGrupHilang(p2003);
    expect(hasil).toBeInstanceOf(GalatApi);
    expect((hasil as GalatApi).status).toBe(400);
    expect((hasil as GalatApi).pesan).toBe('Ada grup kelas yang tidak ditemukan.');
    const lain = new Prisma.PrismaClientKnownRequestError('x', { code: 'P2002', clientVersion: 'x' });
    expect(galatGrupHilang(lain)).toBe(lain);
    const biasa = new Error('x');
    expect(galatGrupHilang(biasa)).toBe(biasa);
  });
});
