import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  batasHitungMundur,
  bisaUbahJawaban,
  hitungFase,
  jedaDetakDitutup,
  gabungTertunda,
  keadaanLayar,
  pesanJamDiubah,
  samaWaktu,
  terkunciDiFase,
  tingkatTimer,
} from '../src/lib/faseUjian';
import { formatSisa, jamTerakhir, langgananJam } from '../src/lib/jamServer';

const MENIT = 60_000;
const w = {
  mulai: '2026-12-10T01:00:00.000Z',
  selesai: '2026-12-10T02:30:00.000Z',
  batasEdit: '2026-12-10T02:32:00.000Z',
  batasKumpul: '2026-12-10T02:35:00.000Z',
};
const SELESAI = Date.parse(w.selesai);
const EDIT = Date.parse(w.batasEdit);
const KUMPUL = Date.parse(w.batasKumpul);

describe('hitungFase (P3-52)', () => {
  it('mengikuti batas selesai, edit, dan kumpul', () => {
    expect(hitungFase(w, SELESAI - 1)).toBe('BERLANGSUNG');
    expect(hitungFase(w, SELESAI)).toBe('TOLERANSI_EDIT');
    expect(hitungFase(w, EDIT - 1)).toBe('TOLERANSI_EDIT');
    expect(hitungFase(w, EDIT)).toBe('TOLERANSI_KUMPUL');
    expect(hitungFase(w, KUMPUL - 1)).toBe('TOLERANSI_KUMPUL');
    expect(hitungFase(w, KUMPUL)).toBe('DITUTUP');
  });
});

describe('terkunciDiFase dan bisaUbahJawaban (Jo #4, P3-52)', () => {
  it('kunci layar berlaku sampai jamnya, tetapi tidak saat DITUTUP', () => {
    const now = SELESAI - 10 * MENIT;
    expect(terkunciDiFase('BERLANGSUNG', now + 1000, now)).toBe(true);
    expect(terkunciDiFase('BERLANGSUNG', now, now)).toBe(false);
    expect(terkunciDiFase('BERLANGSUNG', null, now)).toBe(false);
    expect(terkunciDiFase('DITUTUP', now + 1000, now)).toBe(false);
  });

  it('jawaban hanya bisa diubah saat berlangsung/toleransi edit dan tidak terkunci', () => {
    expect(bisaUbahJawaban('BERLANGSUNG', false)).toBe(true);
    expect(bisaUbahJawaban('TOLERANSI_EDIT', false)).toBe(true);
    expect(bisaUbahJawaban('BERLANGSUNG', true)).toBe(false);
    expect(bisaUbahJawaban('TOLERANSI_KUMPUL', false)).toBe(false);
    expect(bisaUbahJawaban('DITUTUP', false)).toBe(false);
  });
});

describe('tingkatTimer (P3-52)', () => {
  it('sama dengan warna timer lama: merah ≤ 5 menit, kuning ≤ 10 menit, navy selebihnya', () => {
    expect(tingkatTimer('BERLANGSUNG', 10 * MENIT + 1)).toBe('NORMAL');
    expect(tingkatTimer('BERLANGSUNG', 10 * MENIT)).toBe('WASPADA');
    expect(tingkatTimer('BERLANGSUNG', 5 * MENIT + 1)).toBe('WASPADA');
    expect(tingkatTimer('BERLANGSUNG', 5 * MENIT)).toBe('KRITIS');
    expect(tingkatTimer('TOLERANSI_EDIT', 60 * MENIT)).toBe('KRITIS');
    expect(tingkatTimer('DITUTUP', -MENIT)).toBe('KRITIS');
  });
});

describe('batasHitungMundur (P3-52)', () => {
  it('timer header menghitung mundur ke batas fase yang sedang berjalan', () => {
    expect(batasHitungMundur('BERLANGSUNG', w)).toBe(SELESAI);
    expect(batasHitungMundur('TOLERANSI_EDIT', w)).toBe(EDIT);
    expect(batasHitungMundur('TOLERANSI_KUMPUL', w)).toBe(KUMPUL);
    expect(batasHitungMundur('DITUTUP', w)).toBe(KUMPUL);
  });
});

describe('keadaanLayar (P3-52)', () => {
  it('menggabungkan fase, kunci, dan tingkat timer', () => {
    expect(keadaanLayar(w, null, SELESAI - 20 * MENIT)).toEqual({ fase: 'BERLANGSUNG', terkunci: false, tingkat: 'NORMAL' });
    expect(keadaanLayar(w, SELESAI, SELESAI - 3 * MENIT)).toEqual({ fase: 'BERLANGSUNG', terkunci: true, tingkat: 'KRITIS' });
    expect(keadaanLayar(w, KUMPUL + MENIT, KUMPUL)).toEqual({ fase: 'DITUTUP', terkunci: false, tingkat: 'KRITIS' });
  });

  it('hasilnya sama untuk tik yang berbeda dalam satu detik normal, sehingga tidak memicu render ulang', () => {
    const a = keadaanLayar(w, null, SELESAI - 20 * MENIT);
    const b = keadaanLayar(w, null, SELESAI - 20 * MENIT + 250);
    expect(a.fase).toBe(b.fase);
    expect(a.terkunci).toBe(b.terkunci);
    expect(a.tingkat).toBe(b.tingkat);
  });
});

describe('samaWaktu', () => {
  it('membandingkan keempat batas', () => {
    expect(samaWaktu(w, { ...w })).toBe(true);
    expect(samaWaktu(w, { ...w, selesai: '2026-12-10T02:40:00.000Z' })).toBe(false);
    expect(samaWaktu(w, { ...w, batasKumpul: '2026-12-10T02:45:00.000Z' })).toBe(false);
  });
});

describe('jedaDetakDitutup (P3-52)', () => {
  it('jeda bertahap 2 s, 4 s, 8 s, lalu tetap 8 s tanpa jitter', () => {
    const nol = () => 0;
    expect([1, 2, 3, 4, 5, 50].map((n) => jedaDetakDitutup(n, nol))).toEqual([2000, 4000, 8000, 8000, 8000, 8000]);
  });

  it('jitter selalu di [0, 1000) ms', () => {
    expect(jedaDetakDitutup(1, () => 0.5)).toBe(2500);
    expect(jedaDetakDitutup(3, () => 0.999999)).toBe(8999);
    expect(jedaDetakDitutup(3, () => 1)).toBe(8999);
    expect(jedaDetakDitutup(3, () => -1)).toBe(8000);
    expect(jedaDetakDitutup(3, () => NaN)).toBe(8000);
    for (let i = 0; i < 200; i++) {
      const j = jedaDetakDitutup(2);
      expect(j).toBeGreaterThanOrEqual(4000);
      expect(j).toBeLessThan(5000);
    }
  });

  it('percobaan tidak sah dianggap percobaan pertama', () => {
    expect(jedaDetakDitutup(0, () => 0)).toBe(2000);
    expect(jedaDetakDitutup(-3, () => 0)).toBe(2000);
  });
});

describe('langgananJam (P3-52)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse('2026-12-10T02:00:00.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('semua pendengar berbagi satu interval dan membaca jam yang sama', () => {
    const awal = vi.getTimerCount();
    const a = vi.fn();
    const b = vi.fn();
    const henti1 = langgananJam(250, a);
    const henti2 = langgananJam(250, b);
    expect(vi.getTimerCount()).toBe(awal + 1);
    vi.advanceTimersByTime(1000);
    expect(a).toHaveBeenCalledTimes(4);
    expect(b).toHaveBeenCalledTimes(4);
    expect(jamTerakhir(250)).toBe(Date.parse('2026-12-10T02:00:01.000Z'));
    henti1();
    vi.advanceTimersByTime(250);
    expect(a).toHaveBeenCalledTimes(4);
    expect(b).toHaveBeenCalledTimes(5);
    henti2();
    expect(vi.getTimerCount()).toBe(awal);
  });

  it('nilai stabil di antara tik dan segar saat berlangganan lagi', () => {
    const henti = langgananJam(250, () => undefined);
    const t = jamTerakhir(250);
    vi.advanceTimersByTime(100);
    expect(jamTerakhir(250)).toBe(t);
    henti();
    vi.advanceTimersByTime(10_000);
    const henti2 = langgananJam(250, () => undefined);
    expect(jamTerakhir(250)).toBe(Date.now());
    henti2();
  });

  it('formatSisa tetap sama', () => {
    expect(formatSisa(65_000)).toBe('01:05');
    expect(formatSisa(3_725_000)).toBe('1:02:05');
    expect(formatSisa(-1)).toBe('00:00');
  });
});

describe('pesanJamDiubah (Raka #10)', () => {
  const w = (selesai: string) => ({ mulai: '2026-12-18T00:00:00.000Z', selesai, batasEdit: selesai, batasKumpul: selesai });
  it('memberi tahu jam selesai yang baru beserta arah perubahannya', () => {
    expect(pesanJamDiubah(w('2026-12-18T03:00:00.000Z'), w('2026-12-18T03:15:00.000Z'))).toBe('Jam selesai ujian diubah menjadi pukul 10:15 WIB (diperpanjang 15 menit).');
    expect(pesanJamDiubah(w('2026-12-18T03:00:00.000Z'), w('2026-12-18T02:50:00.000Z'))).toBe('Jam selesai ujian diubah menjadi pukul 09:50 WIB (dimajukan 10 menit).');
  });
  it('tidak memberi tahu apa pun bila jam selesai tetap', () => {
    expect(pesanJamDiubah(w('2026-12-18T03:00:00.000Z'), { ...w('2026-12-18T03:00:00.000Z'), batasKumpul: 'x' })).toBeNull();
  });
});

describe('gabungTertunda (tinjauan C1 no. 7)', () => {
  const server = { 1: { isi: 10, ragu: false } };
  const tertunda = { 1: { isi: 11, ragu: false }, 2: { isi: 22, ragu: true } };
  it('memulihkan jawaban yang belum terkirim selama jawaban masih boleh diubah', () => {
    for (const fase of ['BERLANGSUNG', 'TOLERANSI_EDIT'] as const) expect(gabungTertunda(server, tertunda, fase)).toEqual({ jawaban: { ...server, ...tertunda }, tertahan: 0 });
  });
  it('tidak menampilkan jawaban yang tertahan seolah tersimpan setelah waktu menjawab habis, tetapi menghitungnya', () => {
    for (const fase of ['TOLERANSI_KUMPUL', 'DITUTUP'] as const) expect(gabungTertunda(server, tertunda, fase)).toEqual({ jawaban: server, tertahan: 2 });
    expect(gabungTertunda(server, {}, 'DITUTUP')).toEqual({ jawaban: server, tertahan: 0 });
  });
});
