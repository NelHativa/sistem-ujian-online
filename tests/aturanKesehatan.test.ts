import { describe, expect, it, vi } from 'vitest';
import { PESAN_PERIKSA_GAGAL, detakMerah, diskMerah, keadaanSesi, periksa } from '@/lib/aturanKesehatan';

// Raka #14: ambang merah halaman kesehatan sistem, dan satu pemeriksaan yang gagal tidak menjatuhkan yang lain.
const now = new Date('2026-12-18T05:00:00Z');
const MENIT = 60_000;

describe('ambang halaman kesehatan', () => {
  it('detak penjadwal merah bila lebih dari 30 detik atau belum pernah ada', () => {
    expect(detakMerah(30)).toBe(false);
    expect(detakMerah(30.001)).toBe(true);
    expect(detakMerah(null)).toBe(true);
  });

  it('disk merah bila sisa kurang dari 10%', () => {
    expect(diskMerah(10)).toBe(false);
    expect(diskMerah(9.99)).toBe(true);
  });

  it('sesi berlangsung sampai batas kumpul; telat ditutup bila lewat lebih dari 1 menit setelah batas kumpul dan masih terbuka', () => {
    const sesi = (mulaiMenitLalu: number, durasi: number, ditutup = false) => ({
      mulai: new Date(now.getTime() - mulaiMenitLalu * MENIT),
      selesai: new Date(now.getTime() - (mulaiMenitLalu - durasi) * MENIT),
      toleransiKumpulMenit: 3,
      ditutupAt: ditutup ? now : null,
    });
    expect(keadaanSesi(sesi(-5, 60), now)).toBe('BELUM_MULAI');
    expect(keadaanSesi(sesi(30, 60), now)).toBe('BERLANGSUNG');
    expect(keadaanSesi(sesi(62, 60), now)).toBe('BERLANGSUNG'); // masih dalam toleransi kumpul
    expect(keadaanSesi(sesi(64, 60), now)).toBe('MENUNGGU_PENJADWAL'); // lewat batas kumpul < 1 menit
    expect(keadaanSesi(sesi(64.5, 60), now)).toBe('TELAT_DITUTUP');
    expect(keadaanSesi(sesi(200, 60, true), now)).toBe('DITUTUP');
  });

  it('periksa() mengubah galat menjadi hasil gagal tanpa melempar', async () => {
    expect(await periksa('x', async () => 5)).toEqual({ ok: true, nilai: 5 });
    const galat = vi.spyOn(console, 'error').mockImplementation(() => {});
    const hasil = await periksa('disk', async () => {
      throw new Error("statfs gagal di /var/data/rahasia: prisma.$queryRaw invocation");
    });
    expect(hasil).toEqual({ ok: false, pesan: PESAN_PERIKSA_GAGAL });
    // Jalur dan potongan kode tidak bocor ke klien, tetapi galat lengkapnya dicatat di log server.
    expect(JSON.stringify(hasil)).not.toContain('/var/data');
    expect(galat).toHaveBeenCalledWith(expect.stringContaining('disk'), expect.any(Error));
    galat.mockRestore();
  });
});
