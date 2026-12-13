import { beforeEach, describe, expect, it, vi } from 'vitest';

// P3-09: contoh test route yang mengimpor lewat alias `@/` (vitest.config.ts). Cookie dari `next/headers` diganti tiruan,
// sehingga route bisa dipanggil langsung tanpa server Next. Test di file ini tidak menyentuh database: tanpa cookie,
// route berhenti sebelum query pertama. Test yang butuh data (hak akses, alur ujian) memakai pola yang sama dengan
// cookie berisi id SesiLogin sungguhan dan DATABASE_URL ke PostgreSQL uji.
const cookieTiruan = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (nama: string) => (cookieTiruan.has(nama) ? { name: nama, value: cookieTiruan.get(nama) } : undefined) }),
}));

import { GET as stateUjian } from '@/app/api/ujian/[sesiId]/route';
import { GET as unduhLampiran } from '@/app/api/lampiran/[id]/route';

const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });

describe('route tanpa login', () => {
  beforeEach(() => cookieTiruan.clear());

  it('state ujian siswa menjawab 401 dengan kode LOGIN', async () => {
    const r = await stateUjian(new Request('http://uji/api/ujian/1'), params({ sesiId: '1' }));
    expect(r.status).toBe(401);
    expect(await r.json()).toMatchObject({ kode: 'LOGIN' });
  });

  it('lampiran hitungan menolak yang bukan admin atau guru', async () => {
    const r = await unduhLampiran(new Request('http://uji/api/lampiran/abc'), params({ id: 'abc' }));
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual({ pesan: 'Harus login sebagai admin atau guru.' });
  });
});
