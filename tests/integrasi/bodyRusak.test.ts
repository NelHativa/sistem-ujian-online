import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// P3-06 (server): body JSON rusak, kosong, atau bukan objek menjawab 400 di route api/admin dan api/guru, bukan 500.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

import { POST as aksiSesi } from '@/app/api/admin/sesi/[id]/aksi/route';
import { POST as buatSesi } from '@/app/api/admin/sesi/route';
import { POST as pengaturan } from '@/app/api/admin/pengaturan/route';
import { PUT as beritaAcara } from '@/app/api/guru/mengawas/[sesiId]/berita-acara/route';
import { POST as aksiPengawas } from '@/app/api/guru/mengawas/[sesiId]/aksi/route';
import { PUT as simpanNilai } from '@/app/api/guru/nilai/[pesertaId]/route';
import { PATCH as ubahPaket, POST as tambahSoal } from '@/app/api/guru/paket/[id]/route';
import { POST as buatPaket } from '@/app/api/guru/paket/route';
import { PUT as ubahSoal } from '@/app/api/guru/soal/[id]/route';
import { DataUji, Perangkat, SOAL_CAMPURAN, menitDariSekarang, params, prisma } from './bantu';

const data = new DataUji('bodyrusak');
const BODY_RUSAK = ['{rusak', '', 'null', '"teks"', '12'];
let utama: Perangkat;
let guru: Perangkat;
let sesiId: number;
let paketId: number;
let soalId: number;
let pesertaId: number;

const req = (metode: string, body: string) => new Request('http://uji/x', { method: metode, headers: { 'content-type': 'application/json' }, body: body === '' ? undefined : body });

beforeAll(async () => {
  const sekolah = await data.buatSekolah();
  const { paket, soal } = await data.buatPaket(sekolah, SOAL_CAMPURAN);
  paketId = paket.id;
  soalId = soal[0].id;
  await prisma.paketSoal.update({ where: { id: paketId }, data: { status: 'DRAF', finalAt: null } });
  await prisma.penugasan.create({ data: { guruId: sekolah.guru.id, mapelId: sekolah.mapel.id, kelasId: sekolah.kelas.id } });
  const siswa = await data.buatSiswa(sekolah.kelas.id);
  const sesi = await data.buatSesi(sekolah.kelas.id, { paketId, mulai: menitDariSekarang(-120), selesai: menitDariSekarang(-60), ditutupAt: menitDariSekarang(-50) });
  sesiId = sesi.id;
  pesertaId = (await data.buatPeserta(sesi.id, siswa.id)).id;
  await prisma.pengawasSesi.create({ data: { sesiId, guruId: sekolah.guru.id } });
  utama = await data.perangkatAdmin((await data.buatAdmin({ peran: 'UTAMA' })).id);
  guru = await data.perangkatGuru(sekolah.guru.id);
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('body JSON rusak menjawab 400 (P3-06)', () => {
  it.each(BODY_RUSAK)('route admin, body %j', async (body) => {
    expect((await utama.panggil(() => buatSesi(req('POST', body)))).status).toBe(400);
    expect((await utama.panggil(() => pengaturan(req('POST', body)))).status).toBe(400);
    expect((await utama.panggil(() => aksiSesi(req('POST', body), params({ id: String(sesiId) })))).status).toBe(400);
  });

  it.each(BODY_RUSAK)('route guru, body %j', async (body) => {
    expect((await guru.panggil(() => buatPaket(req('POST', body)))).status).toBe(400);
    expect((await guru.panggil(() => tambahSoal(req('POST', body), params({ id: String(paketId) })))).status).toBe(400);
    expect((await guru.panggil(() => ubahPaket(req('PATCH', body), params({ id: String(paketId) })))).status).toBe(400);
    expect((await guru.panggil(() => ubahSoal(req('PUT', body), params({ id: String(soalId) })))).status).toBe(400);
    expect((await guru.panggil(() => simpanNilai(req('PUT', body), params({ pesertaId: String(pesertaId) })))).status).toBe(400);
    expect((await guru.panggil(() => aksiPengawas(req('POST', body), params({ sesiId: String(sesiId) })))).status).toBe(400);
    expect((await guru.panggil(() => beritaAcara(req('PUT', body), params({ sesiId: String(sesiId) })))).status).toBe(400);
  });
});
