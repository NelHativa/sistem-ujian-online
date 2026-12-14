import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// P3-17: semua API guru dijaga aksesGuru() (atau aksesPaket()/aksesSesiPengawas() yang memakainya), sehingga akun yang
// belum login atau masih wajib ganti password ditolak sebelum query data pertama. guruLogin() diganti tiruan, jadi test
// ini tidak menyentuh database.
const { guruLoginTiruan } = vi.hoisted(() => ({ guruLoginTiruan: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock('@/lib/auth', async (asli) => ({ ...(await asli<typeof import('@/lib/auth')>()), guruLogin: () => guruLoginTiruan() }));

import { PUT as simpanNilai } from '@/app/api/guru/nilai/[pesertaId]/route';
import { PUT as simpanPoinEsai } from '@/app/api/guru/nilai/[pesertaId]/esai/[soalId]/route';
import { POST as kunciNilai } from '@/app/api/guru/nilai/kunci/route';
import { POST as buatPaket } from '@/app/api/guru/paket/route';
import { POST as salinPaket } from '@/app/api/guru/paket/[id]/salin/route';
import { DELETE as hapusSoal, PUT as ubahSoal } from '@/app/api/guru/soal/[id]/route';
import { GET as templatSoal } from '@/app/api/guru/templat-soal/route';
import { POST as unggahGambar } from '@/app/api/unggah/route';

const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });
const json = (metode: string, body: unknown) => ({ method: metode, body: JSON.stringify(body) });

const PANGGILAN: [string, () => Promise<Response>][] = [
  ['PUT poin esai per nomor', () => simpanPoinEsai(new Request('http://uji/api/guru/nilai/1/esai/2', json('PUT', { poin: 1 })), params({ pesertaId: '1', soalId: '2' }))],
  ['POST kunci nilai', () => kunciNilai(new Request('http://uji/api/guru/nilai/kunci', json('POST', { sesiId: 1, kelasId: 1, aksi: 'KUNCI' })))],
  ['POST salin paket', () => salinPaket(new Request('http://uji/api/guru/paket/1/salin', json('POST', {})), params({ id: '1' }))],
  ['GET templat soal', () => templatSoal()],
  ['PUT nilai per siswa', () => simpanNilai(new Request('http://uji/api/guru/nilai/1', json('PUT', { nilaiAkhir: 80 })), params({ pesertaId: '1' }))],
  ['POST paket baru', () => buatPaket(new Request('http://uji/api/guru/paket', json('POST', { mapelId: 1, tingkat: 'X', jenisUjian: 'PTS' })))],
  // soal/[id] memakai id yang tidak ada: penjaga harus menolak sebelum mencari soal, bukan menjawab 404.
  ['PUT ubah soal', () => ubahSoal(new Request('http://uji/api/guru/soal/999999999', json('PUT', { tipe: 'PG', teks: 'x' })), params({ id: '999999999' }))],
  ['DELETE hapus soal', () => hapusSoal(new Request('http://uji/api/guru/soal/999999999', { method: 'DELETE' }), params({ id: '999999999' }))],
  ['POST unggah gambar', () => unggahGambar(new Request('http://uji/api/unggah', { method: 'POST', body: new FormData() }))],
];

describe('penjaga API guru (P3-17)', () => {
  beforeEach(() => guruLoginTiruan.mockReset());

  it.each(PANGGILAN)('%s menolak akun yang wajib ganti password', async (_nama, panggil) => {
    guruLoginTiruan.mockResolvedValue({ sesiLogin: { id: 's' }, guru: { id: 1, nama: 'Uji', harusGantiPassword: true, penugasan: [] } });
    const r = await panggil();
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ pesan: 'Ganti password terlebih dahulu.' });
  });

  it.each(PANGGILAN.filter(([nama]) => nama === 'GET templat soal' || nama === 'POST kunci nilai'))('%s tanpa login menjawab 401', async (_nama, panggil) => {
    guruLoginTiruan.mockResolvedValue(null);
    const r = await panggil();
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual({ pesan: 'Harus login sebagai guru.' });
  });

  it('tidak ada route api/guru yang memanggil guruLogin() langsung', () => {
    const akar = path.join(__dirname, '..', 'src', 'app', 'api', 'guru');
    const route = readdirSync(akar, { recursive: true, encoding: 'utf8' }).filter((f) => path.basename(f) === 'route.ts');
    expect(route.length).toBeGreaterThan(0);
    const langsung = route.filter((f) => /guruLogin\(/.test(readFileSync(path.join(akar, f), 'utf8')));
    expect(langsung).toEqual([]);
  });
});
