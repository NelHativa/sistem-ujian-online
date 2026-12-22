import { describe, expect, it } from 'vitest';
import { harusKumpulOtomatis, harusMajuPaksa, JEDA_KUMPUL_OTOMATIS } from '@/lib/kumpulOtomatis';
import { jedaAcak } from '@/lib/jeda';

// Saran #4: kapan kumpul otomatis dimulai dan kapan layar soal harus maju.

describe('harusKumpulOtomatis (Saran #4)', () => {
  it('hanya di TOLERANSI_KUMPUL, belum kumpul, belum diminta', () => {
    expect(harusKumpulOtomatis('TOLERANSI_KUMPUL', false, false)).toBe(true);
  });

  it('tidak jalan selama jawaban masih bisa diubah', () => {
    expect(harusKumpulOtomatis('BERLANGSUNG', false, false)).toBe(false);
    expect(harusKumpulOtomatis('TOLERANSI_EDIT', false, false)).toBe(false);
  });

  it('tidak jalan di DITUTUP (overlay dan detak lama yang menangani)', () => {
    expect(harusKumpulOtomatis('DITUTUP', false, false)).toBe(false);
  });

  it('tidak diulang bila sudah kumpul atau sudah diminta', () => {
    expect(harusKumpulOtomatis('TOLERANSI_KUMPUL', true, false)).toBe(false);
    expect(harusKumpulOtomatis('TOLERANSI_KUMPUL', false, true)).toBe(false);
  });
});

describe('harusMajuPaksa (Saran #4)', () => {
  it('maju bila di toleransi kumpul', () => {
    expect(harusMajuPaksa('TOLERANSI_KUMPUL', false)).toBe(true);
  });

  it('maju bila ada kumpul tertunda, walau fase masih berlangsung (offline sebelum reload)', () => {
    expect(harusMajuPaksa('BERLANGSUNG', true)).toBe(true);
    expect(harusMajuPaksa('TOLERANSI_EDIT', true)).toBe(true);
  });

  it('tidak maju saat masih bisa menjawab dan tidak ada kumpul tertunda', () => {
    expect(harusMajuPaksa('BERLANGSUNG', false)).toBe(false);
    expect(harusMajuPaksa('TOLERANSI_EDIT', false)).toBe(false);
  });

  it('DITUTUP tanpa kumpul tertunda tetap ditangani overlay lama', () => {
    expect(harusMajuPaksa('DITUTUP', false)).toBe(false);
  });
});

describe('jitter kumpul otomatis', () => {
  it('selalu di 0–10 detik', () => {
    expect(jedaAcak(JEDA_KUMPUL_OTOMATIS, () => 0)).toBe(0);
    expect(jedaAcak(JEDA_KUMPUL_OTOMATIS, () => 0.999999)).toBeLessThanOrEqual(10_000);
    expect(jedaAcak(JEDA_KUMPUL_OTOMATIS, () => 1)).toBe(10_000);
  });
});
