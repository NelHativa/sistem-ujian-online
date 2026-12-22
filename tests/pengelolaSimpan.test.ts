import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PengelolaSimpan, type StatusSimpan } from '@/components/ujian/pengelolaSimpan';

// Raka #10: jam selesai bisa diubah admin selagi siswa mengerjakan. Jawaban yang ditolak karena waktu (409 TERKUNCI) tidak boleh hilang:
// bila jamnya diperpanjang, antrean dikirim lagi. Hanya SUDAH_KUMPUL yang membuang antrean.

type Balasan = { status: number; isi: Record<string, unknown> };
let balasanJawaban: Balasan[];
let balasanDetak: Balasan[];
let kiriman: { url: string; body: unknown }[];

const json = (b: Balasan) => ({ ok: b.status < 400, status: b.status, json: async () => b.isi });
const waktu = { mulai: '', selesai: '', batasEdit: '', batasKumpul: '' };
const detakKerjakan = (fase = 'BERLANGSUNG', langkah = 'KERJAKAN'): Balasan => ({
  status: 200,
  isi: { serverNow: new Date().toISOString(), fase, langkah, pelanggaran: 0, jamKumpul: null, waktu },
});

beforeEach(() => {
  balasanJawaban = [];
  balasanDetak = [];
  kiriman = [];
  const simpanan = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => simpanan.get(k) ?? null, setItem: (k: string, v: string) => simpanan.set(k, v) });
  vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: { body?: string }) => {
      kiriman.push({ url, body: init?.body ? JSON.parse(init.body) : null });
      if (url.endsWith('/jawaban')) return json(balasanJawaban.shift() ?? { status: 200, isi: { ok: true } });
      if (url.endsWith('/detak')) return json(balasanDetak.shift() ?? detakKerjakan());
      return json({ status: 200, isi: {} });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

function buat() {
  const status: StatusSimpan[] = [];
  const m = new PengelolaSimpan(7, 70, {
    kumpul: () => {},
    status: (s) => status.push(s),
    pelanggaran: () => {},
    kunci: () => {},
    loginHabis: () => {},
    sudahKumpul: () => {},
    detak: () => {},
  });
  return { m, status, terakhir: () => status.at(-1) };
}
const kirimanJawaban = () => kiriman.filter((k) => k.url.endsWith('/jawaban'));

describe('PengelolaSimpan saat jam diubah admin', () => {
  it('409 TERKUNCI menyimpan antrean, lalu mengirimnya lagi setelah detak menunjukkan jawaban boleh diubah', async () => {
    const { m, terakhir } = buat();
    balasanJawaban.push({ status: 409, isi: { kode: 'TERKUNCI', pesan: 'Waktu habis' } });
    balasanDetak.push(detakKerjakan('TOLERANSI_KUMPUL'));
    m.ubah(1, 11, false, false);
    await m.kirim();
    expect(terakhir()).toBe('terkunci');
    expect(m.tertunda()).toEqual({ 1: { isi: 11, ragu: false } });
    // Ketikan selama terkunci tetap disimpan di perangkat, tidak dikirim.
    m.ubah(2, 22, false, false);
    await m.kirim();
    expect(kirimanJawaban()).toHaveLength(1);
    expect(Object.keys(m.tertunda())).toEqual(['1', '2']);

    // Detak berikutnya: admin memperpanjang jam selesai.
    await m.detak();
    await vi.waitFor(() => expect(terakhir()).toBe('tersimpan'));
    expect(kirimanJawaban()).toHaveLength(2);
    expect(kirimanJawaban()[1].body).toEqual({ items: [{ soalId: 1, isi: 11, ragu: false }, { soalId: 2, isi: 22, ragu: false }] });
    expect(m.tertunda()).toEqual({});
    m.hentikan();
  });

  it('detak yang masih di masa kumpul tidak membuka kunci', async () => {
    const { m, terakhir } = buat();
    balasanJawaban.push({ status: 409, isi: { kode: 'TERKUNCI' } });
    balasanDetak.push(detakKerjakan('TOLERANSI_KUMPUL'), detakKerjakan('TOLERANSI_KUMPUL'));
    m.ubah(1, 11, false, false);
    await m.kirim();
    await m.detak();
    await m.kirim();
    expect(terakhir()).toBe('terkunci');
    expect(kirimanJawaban()).toHaveLength(1);
    expect(m.tertunda()).toEqual({ 1: { isi: 11, ragu: false } });
    m.hentikan();
  });

  it('409 SUDAH_KUMPUL membuang antrean dan tidak pernah dibuka lagi', async () => {
    const { m, terakhir } = buat();
    balasanJawaban.push({ status: 409, isi: { kode: 'SUDAH_KUMPUL' } });
    m.ubah(1, 11, false, false);
    await m.kirim();
    expect(terakhir()).toBe('terkunci');
    expect(m.tertunda()).toEqual({});
    m.ubah(2, 22, false, false);
    await m.detak();
    await m.kirim();
    expect(m.tertunda()).toEqual({});
    expect(kirimanJawaban()).toHaveLength(1);
    m.hentikan();
  });
});
