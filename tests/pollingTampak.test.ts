import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pollingSaatTampak } from '@/lib/pollingTampak';

/** Dokumen tiruan: cukup `hidden` dan event `visibilitychange`. */
function dokumen(hidden = false) {
  const target = new EventTarget();
  const dok = {
    hidden,
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    ubah(h: boolean) {
      dok.hidden = h;
      target.dispatchEvent(new Event('visibilitychange'));
    },
  };
  return dok;
}

describe('pollingSaatTampak (#17)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('memuat segera dan tiap interval selama tab tampak', () => {
    const muat = vi.fn();
    pollingSaatTampak(muat, 5000, dokumen());
    expect(muat).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(15_000);
    expect(muat).toHaveBeenCalledTimes(4);
  });

  it('berhenti saat tab tersembunyi dan langsung menyegarkan saat kembali', () => {
    const muat = vi.fn();
    const dok = dokumen();
    pollingSaatTampak(muat, 5000, dok);
    dok.ubah(true);
    vi.advanceTimersByTime(60_000);
    expect(muat).toHaveBeenCalledTimes(1);
    dok.ubah(false);
    expect(muat).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(5000);
    expect(muat).toHaveBeenCalledTimes(3);
  });

  it('halaman yang dibuka di tab latar tetap memuat sekali, lalu polling mulai saat tampak; event ganda tidak membuat interval ganda', () => {
    const muat = vi.fn();
    const dok = dokumen(true);
    pollingSaatTampak(muat, 5000, dok);
    expect(muat).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(20_000);
    expect(muat).toHaveBeenCalledTimes(1);
    dok.ubah(false);
    dok.ubah(false);
    expect(muat).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(5000);
    expect(muat).toHaveBeenCalledTimes(3);
  });

  it('fungsi penghenti menghentikan interval dan pendengar event', () => {
    const muat = vi.fn();
    const dok = dokumen();
    const henti = pollingSaatTampak(muat, 5000, dok);
    henti();
    vi.advanceTimersByTime(20_000);
    dok.ubah(true);
    dok.ubah(false);
    expect(muat).toHaveBeenCalledTimes(1);
  });
});
