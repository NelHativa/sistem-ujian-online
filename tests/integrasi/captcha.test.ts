import { afterAll, describe, expect, it, vi } from 'vitest';

// P3-14: captcha sekali pakai secara atomik. Dua permintaan bersamaan dengan jawaban benar: tepat satu lolos.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

import { periksaCaptcha } from '@/lib/captcha';
import { DataUji, prisma } from './bantu';

const data = new DataUji('captcha');

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('periksaCaptcha (P3-14)', () => {
  it('captcha benar hanya bisa dipakai sekali, juga saat dua panggilan bersamaan', async () => {
    for (let putaran = 0; putaran < 8; putaran++) {
      const { captchaId, captcha } = await data.captcha();
      const hasil = await Promise.all([periksaCaptcha(captchaId, captcha), periksaCaptcha(captchaId, captcha), periksaCaptcha(captchaId, captcha)]);
      expect(hasil.filter(Boolean)).toHaveLength(1);
      expect(await periksaCaptcha(captchaId, captcha)).toBe(false);
    }
  });

  it('jawaban salah menghanguskan captcha, dan captcha kedaluwarsa atau tak dikenal ditolak', async () => {
    const { captchaId, captcha } = await data.captcha();
    expect(await periksaCaptcha(captchaId, 'SALAH')).toBe(false);
    expect(await periksaCaptcha(captchaId, captcha)).toBe(false);
    expect(await periksaCaptcha('tidak-ada', 'ABCDE')).toBe(false);
    expect(await periksaCaptcha(undefined, undefined)).toBe(false);
    const lama = await data.captcha();
    await prisma.captcha.update({ where: { id: lama.captchaId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await periksaCaptcha(lama.captchaId, lama.captcha)).toBe(false);
  });

  it('jawaban tidak peka huruf besar-kecil dan spasi di tepi', async () => {
    const { captchaId, captcha } = await data.captcha();
    expect(await periksaCaptcha(captchaId, ` ${captcha.toLowerCase()} `)).toBe(true);
  });
});
