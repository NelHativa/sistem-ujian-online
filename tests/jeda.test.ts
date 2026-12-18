import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  JEDA_BUKA_SOAL,
  JEDA_DETAK,
  JEDA_DETAK_PERTAMA,
  JEDA_SINKRON_BELUM_MULAI,
  JEDA_SINKRON_JAUH,
  JEDA_SINKRON_RUANG_TUNGGU,
  SINKRON_BERKALA_SEBELUM_MS,
  jedaAcak,
  rentangSinkronMenunggu,
  ulangiDenganJeda,
} from '../src/lib/jeda';

describe('jedaAcak', () => {
  it('memetakan acak 0 ke batas bawah dan acak mendekati 1 ke batas atas', () => {
    expect(jedaAcak([9_000, 11_000], () => 0)).toBe(9_000);
    expect(jedaAcak([9_000, 11_000], () => 0.999999)).toBe(11_000);
    expect(jedaAcak([9_000, 11_000], () => 0.5)).toBe(10_000);
  });

  it('tidak pernah keluar dari rentang walau sumber acak aneh', () => {
    for (const x of [-1, 1, 2, NaN, Infinity, -Infinity]) {
      const j = jedaAcak([0, 5_000], () => x);
      expect(j).toBeGreaterThanOrEqual(0);
      expect(j).toBeLessThanOrEqual(5_000);
      expect(Number.isInteger(j)).toBe(true);
    }
    expect(jedaAcak([0, 5_000], () => NaN)).toBe(0);
  });

  it('menukar rentang terbalik dan tidak menghasilkan nilai negatif', () => {
    expect(jedaAcak([11_000, 9_000], () => 0)).toBe(9_000);
    expect(jedaAcak([-500, -100], () => 0.5)).toBe(0);
  });

  it('rentang bawaan sesuai rencana sebar beban', () => {
    expect(JEDA_BUKA_SOAL).toEqual([0, 5_000]);
    expect(JEDA_DETAK_PERTAMA).toEqual([0, 10_000]);
    expect(JEDA_DETAK).toEqual([9_000, 11_000]);
    // Jarak terpanjang antar detak (detak pertama terlambat + siklus terpanjang) tetap di bawah ambang online Pantau 25 s.
    expect(JEDA_DETAK_PERTAMA[1] + JEDA_DETAK[1]).toBeLessThan(25_000);
  });
});

describe('ulangiDenganJeda', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('memakai jeda(0) sebelum putaran pertama, lalu jeda(n) per putaran', async () => {
    const tugas = vi.fn();
    const jeda = vi.fn((ke: number) => (ke === 0 ? 3_000 : 10_000));
    const berhenti = ulangiDenganJeda(tugas, jeda);
    await vi.advanceTimersByTimeAsync(2_999);
    expect(tugas).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(tugas).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(tugas).toHaveBeenCalledTimes(2);
    expect(jeda.mock.calls.map((c) => c[0])).toEqual([0, 1, 2]);
    berhenti();
  });

  it('menunggu Promise tugas selesai sebelum menjadwalkan putaran berikutnya', async () => {
    let selesai: () => void = () => undefined;
    const tugas = vi.fn(() => new Promise<void>((r) => (selesai = r)));
    const berhenti = ulangiDenganJeda(tugas, () => 1_000);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(tugas).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(tugas).toHaveBeenCalledTimes(1);
    selesai();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(tugas).toHaveBeenCalledTimes(2);
    berhenti();
  });

  it('penghenti membatalkan timer yang menunggu dan putaran yang sedang berjalan tidak dijadwalkan ulang', async () => {
    let selesai: () => void = () => undefined;
    const tugas = vi.fn(() => new Promise<void>((r) => (selesai = r)));
    const berhenti = ulangiDenganJeda(tugas, () => 1_000);
    await vi.advanceTimersByTimeAsync(1_000);
    berhenti();
    selesai();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(tugas).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);

    const tugas2 = vi.fn();
    ulangiDenganJeda(tugas2, () => 1_000)();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(tugas2).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('galat dari tugas tidak menghentikan pengulangan', async () => {
    const tugas = vi.fn(() => Promise.reject(new Error('jaringan')));
    const berhenti = ulangiDenganJeda(tugas, () => 1_000);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(tugas).toHaveBeenCalledTimes(3);
    berhenti();
  });
});

describe('rentangSinkronMenunggu (Raka #10)', () => {
  it('jauh dari jam tujuan tetap sinkron, tetapi jarang, supaya jam yang diubah admin terlihat tanpa reload', () => {
    expect(rentangSinkronMenunggu(SINKRON_BERKALA_SEBELUM_MS + 1, JEDA_SINKRON_RUANG_TUNGGU)).toEqual(JEDA_SINKRON_JAUH);
    expect(rentangSinkronMenunggu(SINKRON_BERKALA_SEBELUM_MS, JEDA_SINKRON_RUANG_TUNGGU)).toEqual(JEDA_SINKRON_RUANG_TUNGGU);
    expect(rentangSinkronMenunggu(-5_000, JEDA_SINKRON_BELUM_MULAI)).toEqual(JEDA_SINKRON_BELUM_MULAI);
    // Masih di bawah batas sesi login tidak aktif dan jauh lebih jarang dari detak ujian.
    expect(JEDA_SINKRON_JAUH[0]).toBeGreaterThan(JEDA_SINKRON_BELUM_MULAI[1]);
    expect(JEDA_SINKRON_JAUH[1]).toBeLessThanOrEqual(90_000);
  });
});
