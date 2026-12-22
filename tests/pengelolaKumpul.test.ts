import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PengelolaSimpan, type HasilKumpul } from '@/components/ujian/pengelolaSimpan';

// Saran #4: kumpul lewat antrean PengelolaSimpan. Jawaban dikirim dulu, kumpul tertunda saat offline disimpan di perangkat
// dan dicoba lagi (termasuk setelah reload dan setelah layar ditutup), 409 menghasilkan `tuntas`.

type Balasan = { status: number; isi: Record<string, unknown> } | 'putus';
type Kiriman = { url: string; body: Record<string, any> | null };

const KUNCI = 'ujian-antrean-70';
const JAM = '2026-12-22T10:00:00.000Z';
let simpanan: Map<string, string>;
let kiriman: Kiriman[];
let balas: (url: string) => Balasan;

const json = (b: Exclude<Balasan, 'putus'>) => ({ ok: b.status < 400, status: b.status, json: async () => b.isi });
const OK_JAWABAN: Balasan = { status: 200, isi: { ok: true } };
const OK_KUMPUL: Balasan = { status: 200, isi: { ok: true, jamKumpul: JAM } };

beforeEach(() => {
  simpanan = new Map();
  kiriman = [];
  balas = (url) => (url.endsWith('/jawaban') ? OK_JAWABAN : OK_KUMPUL);
  vi.stubGlobal('localStorage', { getItem: (k: string) => simpanan.get(k) ?? null, setItem: (k: string, v: string) => simpanan.set(k, v) });
  vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: { body?: string }) => {
      kiriman.push({ url, body: init?.body ? JSON.parse(init.body) : null });
      const b = balas(url);
      if (b === 'putus') throw new TypeError('Failed to fetch');
      return json(b);
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const urlKumpul = () => kiriman.filter((k) => k.url.endsWith('/kumpul'));
const urlJawaban = () => kiriman.filter((k) => k.url.endsWith('/jawaban'));
const tersimpan = () => JSON.parse(simpanan.get(KUNCI) ?? '{}');

function buat() {
  const hasil: HasilKumpul[] = [];
  const hitung = { login: 0 };
  const m = new PengelolaSimpan(7, 70, {
    kumpul: (h) => hasil.push(h),
    status: () => {},
    pelanggaran: () => {},
    kunci: () => {},
    loginHabis: () => {
      hitung.login += 1;
    },
    sudahKumpul: () => {},
    detak: () => {},
  });
  return { m, hasil, hitung };
}

describe('kumpul lewat antrean (Saran #4)', () => {
  it('jawaban di antrean dikirim dulu, baru kumpul; otomatis: true terkirim ke server', async () => {
    const { m, hasil } = buat();
    m.ubah(1, 11, false, false); // masih di antrean debounce
    m.kumpul(true);
    await vi.waitFor(() => expect(hasil).toEqual([{ hasil: 'selesai', jamKumpul: JAM }]));
    expect(kiriman.map((k) => k.url.split('/').pop())).toEqual(['jawaban', 'kumpul']);
    expect(urlJawaban()[0].body).toEqual({ items: [{ soalId: 1, isi: 11, ragu: false }] });
    expect(urlKumpul()[0].body).toEqual({ otomatis: true });
    expect(tersimpan().kumpul ?? null).toBeNull();
    expect(m.adaKumpulTertunda()).toBe(false);
    m.hentikan();
  });

  it('kumpul manual mengirim otomatis: false', async () => {
    const { m, hasil } = buat();
    m.kumpul(false);
    await vi.waitFor(() => expect(hasil).toHaveLength(1));
    expect(urlKumpul()[0].body).toEqual({ otomatis: false });
    m.hentikan();
  });

  it('offline: permintaan kumpul disimpan di perangkat dan hasilnya antre', async () => {
    vi.useFakeTimers();
    balas = (url) => (url.endsWith('/kumpul') ? 'putus' : OK_JAWABAN);
    const { m, hasil } = buat();
    m.kumpul(false);
    await vi.waitFor(() => expect(hasil).toEqual([{ hasil: 'antre' }]));
    expect(tersimpan().kumpul).toEqual({ otomatis: false });
    expect(m.adaKumpulTertunda()).toBe(true);
    m.hentikan();
  });

  it('setelah reload, kumpul yang tertunda dikirim lagi dari penyimpanan browser', async () => {
    vi.useFakeTimers();
    balas = (url) => (url.endsWith('/kumpul') ? 'putus' : OK_JAWABAN);
    const pertama = buat();
    pertama.m.kumpul(true);
    await vi.waitFor(() => expect(pertama.hasil).toEqual([{ hasil: 'antre' }]));
    pertama.m.hentikan();

    balas = (url) => (url.endsWith('/kumpul') ? OK_KUMPUL : OK_JAWABAN);
    const setelahReload = buat();
    expect(setelahReload.m.adaKumpulTertunda()).toBe(true);
    setelahReload.m.mulai();
    await vi.waitFor(() => expect(setelahReload.hasil).toEqual([{ hasil: 'selesai', jamKumpul: JAM }]));
    expect(urlKumpul().at(-1)?.body).toEqual({ otomatis: true });
    setelahReload.m.hentikan();
  });

  it('kumpul tertunda tetap dicoba ulang setelah layar ditutup (hentikan)', async () => {
    vi.useFakeTimers();
    balas = (url) => (url.endsWith('/kumpul') ? 'putus' : OK_JAWABAN);
    const { m, hasil } = buat();
    m.kumpul(false);
    await vi.waitFor(() => expect(hasil).toEqual([{ hasil: 'antre' }]));

    balas = (url) => (url.endsWith('/kumpul') ? OK_KUMPUL : OK_JAWABAN);
    m.hentikan();
    await vi.advanceTimersByTimeAsync(3000);
    await vi.waitFor(() => expect(hasil.at(-1)).toEqual({ hasil: 'selesai', jamKumpul: JAM }));
  });

  it('jawaban yang gagal dikirim menahan kumpul: /kumpul baru dikirim setelah jawaban berhasil', async () => {
    vi.useFakeTimers();
    let jawabanGagal = true;
    balas = (url) => (url.endsWith('/jawaban') ? (jawabanGagal ? 'putus' : OK_JAWABAN) : OK_KUMPUL);
    const { m, hasil } = buat();
    m.ubah(1, 11, false, true);
    m.kumpul(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(urlKumpul()).toHaveLength(0);
    expect(hasil).toHaveLength(0);

    jawabanGagal = false;
    await vi.advanceTimersByTimeAsync(3000);
    await vi.waitFor(() => expect(hasil).toEqual([{ hasil: 'selesai', jamKumpul: JAM }]));
    const urutan = kiriman.filter((k) => k.url.endsWith('/jawaban') || k.url.endsWith('/kumpul'));
    expect(urutan.at(-1)?.url.endsWith('/kumpul')).toBe(true);
    m.hentikan();
  });

  it('409 dari server (di luar masa kumpul) menghasilkan tuntas dan membuang kumpul tertunda', async () => {
    balas = (url) => (url.endsWith('/kumpul') ? { status: 409, isi: { pesan: 'Ujian tidak dapat dikumpulkan saat ini.' } } : OK_JAWABAN);
    const { m, hasil } = buat();
    m.kumpul(true);
    await vi.waitFor(() => expect(hasil).toEqual([{ hasil: 'tuntas' }]));
    expect(tersimpan().kumpul ?? null).toBeNull();
    expect(m.adaKumpulTertunda()).toBe(false);
    m.hentikan();
  });

  it('401: menghasilkan login, dan kumpul tetap disimpan untuk setelah login ulang', async () => {
    balas = (url) => (url.endsWith('/kumpul') ? { status: 401, isi: {} } : OK_JAWABAN);
    const { m, hasil, hitung } = buat();
    m.kumpul(false);
    await vi.waitFor(() => expect(hasil).toEqual([{ hasil: 'login' }]));
    expect(hitung.login).toBe(1);
    expect(m.adaKumpulTertunda()).toBe(true);
    m.hentikan();
  });

  it('galat lain dari server (400) menghasilkan galat dengan pesannya, dan tidak diulang', async () => {
    balas = (url) => (url.endsWith('/kumpul') ? { status: 400, isi: { pesan: 'Isi tidak valid.' } } : OK_JAWABAN);
    const { m, hasil } = buat();
    m.kumpul(false);
    await vi.waitFor(() => expect(hasil).toEqual([{ hasil: 'galat', pesan: 'Isi tidak valid.' }]));
    expect(m.adaKumpulTertunda()).toBe(false);
    m.hentikan();
  });

  it('setelah jawaban dinyatakan sudah kumpul, permintaan kumpul baru tidak dikirim', async () => {
    const { m, hasil } = buat();
    m.tandaiSudahKumpul();
    m.kumpul(false);
    await new Promise((r) => setTimeout(r, 10));
    expect(urlKumpul()).toHaveLength(0);
    expect(hasil).toHaveLength(0);
    m.hentikan();
  });

  it('tanpa kumpul tertunda, hentikan tetap menghentikan pengiriman jawaban', async () => {
    const { m } = buat();
    m.hentikan();
    m.ubah(1, 11, false, true);
    await new Promise((r) => setTimeout(r, 10));
    expect(urlJawaban()).toHaveLength(0);
  });
});
