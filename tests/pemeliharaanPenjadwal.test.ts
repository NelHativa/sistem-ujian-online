import { afterEach, describe, expect, it, vi } from 'vitest';

// P3-08: retensi log dan pembuangan catatan login di penjadwal. Database dan modul pembersihan ditiru seluruhnya, jadi test ini tidak pernah menyapu
// sesi atau data siapa pun; yang diuji hanya jadwalnya (sekali per jam, tidak tumpang tindih) dan bahwa kegagalannya tidak menghentikan putaran.
const tiruan = vi.hoisted(() => ({
  findMany: vi.fn(async () => []),
  upsert: vi.fn(async () => ({})),
  retensiLog: vi.fn(),
  buangCatatanLogin: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ prisma: { sesiUjian: { findMany: tiruan.findMany }, statusLayanan: { upsert: tiruan.upsert } } }));
vi.mock('@/lib/pembersihan', () => ({ retensiLog: tiruan.retensiLog, buangCatatanLogin: tiruan.buangCatatanLogin }));

import { putaranPenjadwal, tungguPemeliharaan } from '@/lib/penutupan';

const JAM = 3_600_000;
const t0 = new Date('2026-12-18T00:00:00Z');
const pada = (ms: number) => new Date(t0.getTime() + ms);

afterEach(() => vi.restoreAllMocks());

describe('pemeliharaan berkala penjadwal', () => {
  it('gagal pun tidak menghentikan penyapuan dan detak; dijalankan paling sering sekali per jam; tugas kedua tetap jalan bila yang pertama gagal', async () => {
    const galat = vi.spyOn(console, 'error').mockImplementation(() => {});
    tiruan.retensiLog.mockRejectedValue(new Error('DB putus'));
    tiruan.buangCatatanLogin.mockResolvedValue({ percobaan: 0, captcha: 0 });

    expect(await putaranPenjadwal('terpisah', t0)).toBe(0);
    expect(tiruan.upsert).toHaveBeenCalledTimes(1);
    await tungguPemeliharaan();
    expect(tiruan.retensiLog).toHaveBeenCalledTimes(1);
    expect(tiruan.retensiLog).toHaveBeenCalledWith({ now: t0 });
    expect(tiruan.buangCatatanLogin).toHaveBeenCalledWith({ now: t0 });
    expect(galat).toHaveBeenCalledWith('[penjadwal] retensi log gagal', expect.any(Error));

    // Putaran berikutnya dalam jam yang sama: menyapu dan detak tetap, pemeliharaan tidak.
    expect(await putaranPenjadwal('terpisah', pada(JAM - 1))).toBe(0);
    await tungguPemeliharaan();
    expect(tiruan.upsert).toHaveBeenCalledTimes(2);
    expect(tiruan.retensiLog).toHaveBeenCalledTimes(1);

    tiruan.retensiLog.mockResolvedValue({ kelas: 0, log: 0, gagal: 0 });
    await putaranPenjadwal('terpisah', pada(JAM));
    await tungguPemeliharaan();
    expect(tiruan.retensiLog).toHaveBeenCalledTimes(2);
  });

  it('pemeliharaan yang masih berjalan tidak dimulai ulang dan tidak menahan putaran berikutnya', async () => {
    let selesai!: () => void;
    tiruan.retensiLog.mockReset().mockReturnValue(new Promise<void>((r) => (selesai = r)).then(() => ({ kelas: 0, log: 0, gagal: 0 })));
    await putaranPenjadwal('terpisah', pada(3 * JAM));
    // Putaran berikutnya selesai walau retensi belum selesai, dan tidak memulai retensi kedua meski jamnya sudah lewat.
    expect(await putaranPenjadwal('terpisah', pada(5 * JAM))).toBe(0);
    expect(tiruan.retensiLog).toHaveBeenCalledTimes(1);
    selesai();
    await tungguPemeliharaan();
  });

  it('tetap dijadwalkan walau penyapuan sesi gagal', async () => {
    tiruan.retensiLog.mockReset().mockResolvedValue({ kelas: 0, log: 0, gagal: 0 });
    tiruan.findMany.mockRejectedValueOnce(new Error('DB putus'));
    await expect(putaranPenjadwal('terpisah', pada(10 * JAM))).rejects.toThrow('DB putus');
    await tungguPemeliharaan();
    expect(tiruan.retensiLog).toHaveBeenCalledTimes(1);
    expect(tiruan.retensiLog).toHaveBeenCalledWith({ now: pada(10 * JAM) });
    // Tetap paling sering sekali per jam.
    tiruan.findMany.mockRejectedValueOnce(new Error('DB putus'));
    await expect(putaranPenjadwal('terpisah', pada(11 * JAM - 1))).rejects.toThrow('DB putus');
    await tungguPemeliharaan();
    expect(tiruan.retensiLog).toHaveBeenCalledTimes(1);
  });
});
