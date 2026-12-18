import { afterEach, describe, expect, it, vi } from 'vitest';
import { kirimData, kirimJson } from '@/components/kirimData';

const balas = (isi: BodyInit | null, status = 200) => vi.fn(async () => new Response(isi, { status }));

describe('kirimJson dan kirimData (P3-06, P3-18)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('mengembalikan isi JSON bila berhasil', async () => {
    vi.stubGlobal('fetch', balas(JSON.stringify({ id: 7 })));
    expect(await kirimJson('/x', 'POST', { a: 1 })).toEqual({ ok: true, isi: { id: 7 } });
    expect(await kirimData('/x', 'POST', { a: 1 })).toBeNull();
  });

  it('FormData dikirim apa adanya tanpa Content-Type buatan, supaya browser menulis boundary-nya', async () => {
    const f = balas('{}');
    vi.stubGlobal('fetch', f);
    const form = new FormData();
    await kirimJson('/x', 'POST', form);
    expect(f).toHaveBeenCalledWith('/x', { method: 'POST', headers: undefined, body: form });
  });

  it('balasan galat JSON membawa badannya (mis. rincian per baris jadwal massal)', async () => {
    vi.stubGlobal('fetch', balas(JSON.stringify({ pesan: 'Ada baris salah.', baris: [{ galat: 'x' }] }), 400));
    const r = await kirimJson('/x', 'POST', {});
    expect(r).toEqual({ ok: false, pesan: 'Ada baris salah.', isi: { pesan: 'Ada baris salah.', baris: [{ galat: 'x' }] } });
  });

  it('jaringan putus menjadi pesan, bukan pengecualian', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    const r = await kirimJson('/x', 'POST', {});
    expect(r).toMatchObject({ ok: false });
    expect(r.ok === false && r.pesan).toMatch(/terhubung/);
    expect(await kirimData('/x', 'DELETE')).toMatch(/terhubung/);
  });

  it('balasan galat berisi HTML (bukan JSON) menjadi pesan umum', async () => {
    vi.stubGlobal('fetch', balas('<html>502 Bad Gateway</html>', 502));
    const r = await kirimJson('/x', 'POST', {});
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.pesan).toMatch(/gagal/i);
  });

  it('balasan 200 yang bukan JSON dianggap gagal dengan pesan yang jelas', async () => {
    vi.stubGlobal('fetch', balas('<html>ok</html>', 200));
    const r = await kirimJson('/x', 'POST', {});
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.pesan).toMatch(/bukan JSON/);
    expect(await kirimData('/x', 'POST', {})).toMatch(/bukan JSON/);
  });

  it('membawa pesan dari server bila ada', async () => {
    vi.stubGlobal('fetch', balas(JSON.stringify({ pesan: 'Sudah mengumpulkan.' }), 409));
    expect(await kirimData('/x', 'POST', {})).toBe('Sudah mengumpulkan.');
  });
});
