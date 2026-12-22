import { describe, expect, it } from 'vitest';
import { GalatApi, bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { idDariUrl } from '@/lib/idParam';

describe('galatApi (P3-19, P3-54)', () => {
  it('guruApi tidak lagi me-re-export galat (P3-54): satu alamat impor, yaitu galatApi.ts', async () => {
    const guruApi: Record<string, unknown> = await import('@/lib/guruApi');
    expect(guruApi.GalatApi).toBeUndefined();
    expect(guruApi.jawabGalatApi).toBeUndefined();
    expect(guruApi.bacaBodyJson).toBeUndefined();
  });

  it('jawabGalatApi memetakan GalatApi ke statusnya dan galat lain ke 500', async () => {
    const r = jawabGalatApi(new GalatApi(409, 'Bentrok.'));
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ pesan: 'Bentrok.' });
    const tidakDikenal = jawabGalatApi(new Error('rahasia'));
    expect(tidakDikenal.status).toBe(500);
    expect(JSON.stringify(await tidakDikenal.json())).not.toContain('rahasia');
  });
});

describe('bacaBodyJson (P3-06)', () => {
  const buat = (body: string) => new Request('http://uji/x', { method: 'POST', body });
  it('mengembalikan objek JSON', async () => {
    expect(await bacaBodyJson(buat('{"a":1}'))).toEqual({ a: 1 });
  });
  it.each(['{rusak', '', 'null', '"teks"', '5', '[]', '[1,2]'])('menolak %j dengan 400', async (isi) => {
    await expect(bacaBodyJson(buat(isi))).rejects.toMatchObject({ status: 400 });
  });
});

describe('idDariUrl (P3-15)', () => {
  it('menerima id sah', () => {
    expect(idDariUrl('42')).toBe(42);
    expect(idDariUrl('2147483647')).toBe(2147483647);
  });
  it.each(['abc', '', '0', '-1', '1.5', '1e3', '2147483648', ' 5'])('menolak %j dengan 404', (teks) => {
    expect(() => idDariUrl(teks)).toThrowError(expect.objectContaining({ status: 404 }));
  });
});
