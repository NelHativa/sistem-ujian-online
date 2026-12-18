import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { KartuPembersihan } from '@/components/admin/KartuPembersihan';

// Hitungan hanya dimuat saat tombol Hitung ditekan (M2): saat pertama tampil tombol harus aktif dan ada petunjuknya.
describe('KartuPembersihan', () => {
  it('saat pertama tampil, tombol Hitung aktif dan petunjuk terlihat', () => {
    const html = renderToStaticMarkup(createElement(KartuPembersihan));
    expect(html).toContain('Tekan Hitung');
    expect(html).not.toContain('Menghitung');
    expect(html).toMatch(/<button[^>]*>(?:(?!<\/button>).)*Hitung<\/button>/s);
    expect(html).not.toMatch(/<button[^>]*disabled[^>]*>(?:(?!<\/button>).)*Hitung/s);
  });
});
