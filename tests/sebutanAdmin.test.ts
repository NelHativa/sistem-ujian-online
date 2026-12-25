import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// Saran #12: kanan atas halaman admin cukup menulis perannya, tanpa nama akun dan keterangan cakupan.
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: () => {}, refresh: () => {} }) }));

import { StafShell } from '@/components/StafShell';
import { sebutanAdmin } from '@/lib/dataMasterTampilan';

describe('sebutanAdmin', () => {
  it('Admin Utama tanpa keterangan grup', () => {
    expect(sebutanAdmin('UTAMA', ['Angkatan X', 'Angkatan XI'])).toBe('Admin Utama');
  });

  it('admin grup disebut menurut grupnya', () => {
    expect(sebutanAdmin('GRUP', ['Angkatan XI'])).toBe('Admin Angkatan XI');
    expect(sebutanAdmin('GRUP', ['Angkatan X', 'Angkatan XI'])).toBe('Admin Angkatan X, Angkatan XI');
  });

  it('admin grup yang grupnya sudah tidak ada tetap punya sebutan', () => {
    expect(sebutanAdmin('GRUP', [])).toBe('Admin');
  });
});

describe('kanan atas StafShell', () => {
  const kanan = (props: { nama: string; keterangan?: string }) => {
    const html = renderToStaticMarkup(createElement(StafShell, { peran: 'ADMIN', menu: [], children: null, ...props }));
    return html.match(/<div class="hidden text-right[^>]*>(.*?)<\/div><\/div>/)?.[0] ?? html.match(/<div class="hidden text-right[^>]*>(.*?)<\/div>/)?.[0] ?? '';
  };

  it('tanpa keterangan hanya ada satu baris', () => {
    expect(kanan({ nama: 'Admin Utama' })).not.toContain('text-blue-200');
    expect(kanan({ nama: 'Admin Utama' })).toContain('Admin Utama');
  });

  it('keterangan guru tetap tampil', () => {
    expect(kanan({ nama: 'Rina', keterangan: 'NUPTK 123' })).toContain('NUPTK 123');
  });
});
