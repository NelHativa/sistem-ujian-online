import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// P3-43: getPengaturan() di-cache 15 detik di memori proses; setPengaturan() mengosongkannya. DB diganti tiruan, tanpa menyentuh baris Pengaturan.
const db = vi.hoisted(() => {
  const isi = new Map<string, string>();
  return {
    isi,
    findMany: vi.fn(async () => [...isi].map(([kunci, nilai]) => ({ kunci, nilai }))),
    upsert: vi.fn(async ({ where, update }: { where: { kunci: string }; update: { nilai: string } }) => {
      isi.set(where.kunci, update.nilai);
      return { kunci: where.kunci, nilai: update.nilai };
    }),
  };
});
vi.mock('@/lib/db', () => ({ prisma: { pengaturan: { findMany: db.findMany, upsert: db.upsert } } }));

import { DEFAULTS, getPengaturan, setPengaturan } from '@/lib/settings';

describe('cache Pengaturan (P3-43)', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    db.isi.clear();
    // Mengosongkan cache dari test sebelumnya lewat jalur resmi.
    await setPengaturan('namaSekolah', DEFAULTS.namaSekolah);
    db.isi.clear();
    db.findMany.mockClear();
    db.upsert.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('pembacaan dalam 15 detik memakai cache, setelahnya dimuat ulang', async () => {
    db.isi.set('toleransiEditMenit', '4');
    expect((await getPengaturan()).toleransiEditMenit).toBe(4);
    db.isi.set('toleransiEditMenit', '7');
    vi.advanceTimersByTime(14_999);
    expect((await getPengaturan()).toleransiEditMenit).toBe(4);
    expect(db.findMany).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect((await getPengaturan()).toleransiEditMenit).toBe(7);
    expect(db.findMany).toHaveBeenCalledTimes(2);
  });

  it('pembacaan bersamaan berbagi satu query', async () => {
    await Promise.all([getPengaturan(), getPengaturan(), getPengaturan()]);
    expect(db.findMany).toHaveBeenCalledTimes(1);
  });

  it('setPengaturan mengosongkan cache, jadi halaman Pengaturan langsung membaca nilai baru', async () => {
    expect((await getPengaturan()).suaraSirine).toBe(false);
    await setPengaturan('suaraSirine', true);
    expect((await getPengaturan()).suaraSirine).toBe(true);
    expect(db.findMany).toHaveBeenCalledTimes(2);
  });

  it('pembacaan yang dimulai sebelum penyimpanan selesai tidak meninggalkan nilai lama di cache', async () => {
    let lepas!: () => void;
    db.findMany.mockImplementationOnce(async () => {
      const lama = [...db.isi].map(([kunci, nilai]) => ({ kunci, nilai }));
      await new Promise<void>((r) => (lepas = r));
      return lama;
    });
    const awal = getPengaturan();
    const simpan = setPengaturan('batasTerlambatDefault', 25);
    await simpan;
    lepas();
    expect((await awal).batasTerlambatDefault).toBe(DEFAULTS.batasTerlambatDefault);
    expect((await getPengaturan()).batasTerlambatDefault).toBe(25);
  });

  it('pemuatan yang gagal tidak disimpan di cache', async () => {
    db.findMany.mockRejectedValueOnce(new Error('DB putus'));
    await expect(getPengaturan()).rejects.toThrow('DB putus');
    db.isi.set('namaSekolah', 'SMAS Uji');
    expect((await getPengaturan()).namaSekolah).toBe('SMAS Uji');
    expect(db.findMany).toHaveBeenCalledTimes(2);
  });
});
