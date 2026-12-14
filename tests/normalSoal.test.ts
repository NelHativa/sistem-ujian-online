import { describe, expect, it, vi } from 'vitest';

// guruApi.ts mengimpor auth.ts, yang memakai next/headers; normalSoal() sendiri tidak membaca cookie.
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));

import { normalSoal } from '@/lib/guruApi';

describe('normalSoal: nama gambar (P3-34)', () => {
  it('hanya meloloskan nama file aman, tanpa folder atau karakter lain', () => {
    const gambar = ['a.png', 'g1-2.jpg', '../x.png', 'a/b.png', 'a\\b.png', 'ada spasi.png', '', 'C:x.png'];
    expect(normalSoal({ tipe: 'PG', teks: 'x', gambar }).gambar).toEqual(['a.png', 'g1-2.jpg']);
  });

  it('gambar yang bukan array diabaikan', () => {
    expect(normalSoal({ tipe: 'PG', teks: 'x', gambar: 'a.png' }).gambar).toEqual([]);
  });
});
