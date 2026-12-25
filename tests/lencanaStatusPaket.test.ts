import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LencanaStatusPaket } from '@/components/LencanaStatusPaket';

// Status paket di Jadwal sesi (admin), beranda guru, dan editor paket.
const render = (status: string, mendesak?: boolean) => renderToStaticMarkup(createElement(LencanaStatusPaket, { status, mendesak }));
const teks = (html: string) => html.replace(/<[^>]+>/g, '').trim();

describe('LencanaStatusPaket', () => {
  it('hanya menulis Final atau Draf', () => {
    expect(teks(render('FINAL', true))).toBe('Final');
    expect(teks(render('DRAF', true))).toBe('Draf');
    expect(teks(render('DRAF'))).toBe('Draf');
  });

  it('Draf berwarna merah di halaman admin dan kuning di halaman guru', () => {
    expect(render('DRAF', true)).toContain('text-rose-700');
    expect(render('DRAF')).toContain('text-amber-800');
  });
});
