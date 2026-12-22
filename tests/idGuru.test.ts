import { describe, expect, it, vi } from 'vitest';

// P3-15: id di URL yang tidak sah (bukan bilangan bulat positif) harus menjawab 404 sebelum menyentuh Prisma.
// Login guru ditiru sebagai guru biasa, dan prisma diganti tiruan yang melempar bila dipanggil, sehingga test ini
// tidak butuh database dan membuktikan bahwa 404 terjadi sebelum query pertama.
const { guruLoginTiruan, prisma } = vi.hoisted(() => {
  const larang = (): unknown =>
    new Proxy(function () {}, {
      get: () => larang(),
      apply: () => {
        throw new Error('prisma tidak boleh dipanggil sebelum id divalidasi');
      },
    });
  return { guruLoginTiruan: vi.fn(), prisma: larang() };
});
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock('@/lib/db', () => ({ prisma }));
vi.mock('@/lib/auth', async (asli) => ({ ...(await asli<typeof import('@/lib/auth')>()), guruLogin: () => guruLoginTiruan() }));

import { PATCH as ubahPaket, POST as tambahSoal } from '@/app/api/guru/paket/[id]/route';
import { POST as impor } from '@/app/api/guru/paket/[id]/impor/route';
import { POST as salinPaket } from '@/app/api/guru/paket/[id]/salin/route';
import { PUT as simpanNilai } from '@/app/api/guru/nilai/[pesertaId]/route';
import { PUT as simpanPoinEsai } from '@/app/api/guru/nilai/[pesertaId]/esai/[soalId]/route';
import { DELETE as hapusSoal, PUT as ubahSoal } from '@/app/api/guru/soal/[id]/route';
import { GET as beritaAcara } from '@/app/api/guru/mengawas/[sesiId]/berita-acara/route';
import { POST as aksiSesi } from '@/app/api/guru/mengawas/[sesiId]/aksi/route';
import { GET as pantau } from '@/app/api/guru/mengawas/[sesiId]/pantau/route';

const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });
const ID_TIDAK_SAH = ['abc', '1.5', '0', '-1', '99999999999'];
const kirim = (metode: string) => new Request('http://uji/api/guru', metode === 'GET' ? { method: 'GET' } : { method: metode, body: JSON.stringify({}) });

const RUTE: [string, (id: string) => Promise<Response>][] = [
  ['PATCH paket', (id) => ubahPaket(kirim('PATCH'), params({ id }))],
  ['POST tambah soal ke paket', (id) => tambahSoal(kirim('POST'), params({ id }))],
  ['POST salin paket', (id) => salinPaket(kirim('POST'), params({ id }))],
  ['POST impor soal', (id) => impor(new Request('http://uji/api/guru/paket/x/impor', { method: 'POST', body: new FormData() }), params({ id }))],
  ['PUT ubah soal', (id) => ubahSoal(kirim('PUT'), params({ id }))],
  ['DELETE hapus soal', (id) => hapusSoal(kirim('DELETE'), params({ id }))],
  ['PUT nilai per siswa', (id) => simpanNilai(kirim('PUT'), params({ pesertaId: id }))],
  ['PUT poin esai, peserta tidak sah', (id) => simpanPoinEsai(kirim('PUT'), params({ pesertaId: id, soalId: '1' }))],
  ['PUT poin esai, soal tidak sah', (id) => simpanPoinEsai(kirim('PUT'), params({ pesertaId: '1', soalId: id }))],
  ['GET berita acara', (id) => beritaAcara(kirim('GET'), params({ sesiId: id }))],
  ['POST aksi sesi', (id) => aksiSesi(kirim('POST'), params({ sesiId: id }))],
  ['GET pantau', (id) => pantau(kirim('GET'), params({ sesiId: id }))],
];

describe('id URL tidak sah menjawab 404 (P3-15)', () => {
  it.each(RUTE)('%s', async (_nama, panggil) => {
    guruLoginTiruan.mockResolvedValue({ sesiLogin: { id: 's' }, guru: { id: 1, nama: 'Uji', harusGantiPassword: false, penugasan: [] } });
    for (const id of ID_TIDAK_SAH) {
      const r = await panggil(id);
      expect(r.status, `id "${id}"`).toBe(404);
    }
  });
});
