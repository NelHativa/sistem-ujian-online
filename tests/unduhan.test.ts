import { describe, expect, it } from 'vitest';
import { responsExcel } from '../src/lib/unduhan';

describe('responsExcel (P3-23)', () => {
  it('nama berisi spasi, kutip, garis miring, dan huruf non-ASCII tidak merusak header', async () => {
    const isi = new Uint8Array([80, 75, 3, 4]);
    const r = responsExcel('Rekap "Seni & Budaya" – X/1 é.xlsx', isi.buffer);
    const header = r.headers.get('content-disposition')!;
    expect(header).toMatch(/^attachment; filename\*=UTF-8''[\w.%-]+$/);
    expect(decodeURIComponent(header.split("''")[1])).toBe('Rekap "Seni & Budaya" – X/1 é.xlsx');
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(isi);
  });
});
