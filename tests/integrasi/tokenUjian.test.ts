import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Jo #10: token ujian (batas percobaan Jo #6) dan ruang tunggu sebelum jam mulai (WAKTU-05).
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

import { BATAS_PERCOBAAN_TOKEN, KUNCI_TOKEN_MENIT } from '@/lib/batasToken';
import { GET as stateUjian } from '@/app/api/ujian/[sesiId]/route';
import { POST as mulai } from '@/app/api/ujian/[sesiId]/mulai/route';
import { POST as kirimToken } from '@/app/api/ujian/[sesiId]/token/route';
import { DataUji, MENIT, Perangkat, SOAL_CAMPURAN, bacaJson, menitDariSekarang, params, permintaanJson, prisma } from './bantu';

const data = new DataUji('token');
let kelasId: number;
let paketId: number;

const state = async (p: Perangkat, sesiId: number) =>
  bacaJson(await p.panggil(() => stateUjian(permintaanJson(`/api/ujian/${sesiId}`, 'GET'), params({ sesiId: String(sesiId) }))));
const token = async (p: Perangkat, sesiId: number, t: string) =>
  bacaJson(await p.panggil(() => kirimToken(permintaanJson(`/api/ujian/${sesiId}/token`, 'POST', { token: t }), params({ sesiId: String(sesiId) }))));
const mulaiUjian = async (p: Perangkat, sesiId: number) =>
  bacaJson(await p.panggil(() => mulai(permintaanJson(`/api/ujian/${sesiId}/mulai`, 'POST'), params({ sesiId: String(sesiId) }))));

/** Token yang pasti salah: angka berbeda dari token sesi. */
const tokenSalah = (benar: string) => (benar === '000000' ? '111111' : '000000');

beforeAll(async () => {
  const sekolah = await data.buatSekolah();
  kelasId = sekolah.kelas.id;
  paketId = (await data.buatPaket(sekolah, SOAL_CAMPURAN)).paket.id;
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('token ujian (Jo #6)', () => {
  let sesi: { id: number; token: string };
  let hpA: Perangkat;
  let hpB: Perangkat;
  let pesertaA: { id: number };
  let pesertaB: { id: number };

  beforeAll(async () => {
    sesi = await data.buatSesi(kelasId, { paketId, mulai: menitDariSekarang(-5), selesai: menitDariSekarang(60) });
    const a = await data.buatSiswa(kelasId);
    const b = await data.buatSiswa(kelasId);
    pesertaA = await data.buatPeserta(sesi.id, a.id);
    pesertaB = await data.buatPeserta(sesi.id, b.id);
    hpA = await data.perangkatSiswa(a.id);
    hpB = await data.perangkatSiswa(b.id);
  });

  it('langkah awal TOKEN, tanpa isi soal', async () => {
    const r = await state(hpA, sesi.id);
    expect(r.status).toBe(200);
    expect(r.isi.langkah).toBe('TOKEN');
    expect(r.isi.soal).toBeUndefined();
  });

  it(`token salah ditolak 400 dengan sisa percobaan, lalu percobaan ke-${BATAS_PERCOBAAN_TOKEN} mengunci 429`, async () => {
    for (let i = 1; i < BATAS_PERCOBAAN_TOKEN; i++) {
      const r = await token(hpA, sesi.id, tokenSalah(sesi.token));
      expect(r.status).toBe(400);
      expect(r.isi.sisaPercobaan).toBe(BATAS_PERCOBAAN_TOKEN - i);
    }
    const sebelum = Date.now();
    const r = await token(hpA, sesi.id, tokenSalah(sesi.token));
    expect(r.status).toBe(429);
    expect(r.isi.kode).toBe('TOKEN_TERKUNCI');
    const p = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: pesertaA.id } });
    // Hitungan dimulai ulang setelah kunci, dan kunci berlaku KUNCI_TOKEN_MENIT menit.
    expect(p.percobaanToken).toBe(0);
    expect(p.tokenTerkunciSampai!.getTime()).toBeGreaterThanOrEqual(sebelum + KUNCI_TOKEN_MENIT * MENIT - 5_000);
    expect(p.tokenLoginId).toBeNull();
  });

  it('selama terkunci, token benar pun ditolak 429 dan langkah tetap TOKEN', async () => {
    const r = await token(hpA, sesi.id, sesi.token);
    expect(r.status).toBe(429);
    expect(r.isi.kode).toBe('TOKEN_TERKUNCI');
    const s = await state(hpA, sesi.id);
    expect(s.isi.langkah).toBe('TOKEN');
    expect(s.isi.tokenTerkunciSampai).not.toBeNull();
  });

  it('kunci yang sudah lewat tidak menghalangi lagi, token benar diterima', async () => {
    await prisma.pesertaSesi.update({ where: { id: pesertaA.id }, data: { tokenTerkunciSampai: new Date(Date.now() - 1_000) } });
    const r = await token(hpA, sesi.id, sesi.token);
    expect(r.status).toBe(200);
    expect((await state(hpA, sesi.id)).isi.langkah).toBe('KONFIRMASI');
    const p = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: pesertaA.id } });
    expect(p).toMatchObject({ percobaanToken: 0, tokenTerkunciSampai: null });
  });

  it('token benar mereset hitungan percobaan salah (peserta lain, tanpa kunci)', async () => {
    for (let i = 0; i < 2; i++) expect((await token(hpB, sesi.id, tokenSalah(sesi.token))).status).toBe(400);
    expect((await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: pesertaB.id } })).percobaanToken).toBe(2);
    const r = await token(hpB, sesi.id, `  ${sesi.token} `);
    expect(r.status).toBe(200);
    const p = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: pesertaB.id } });
    expect(p.percobaanToken).toBe(0);
    expect(p.tokenLoginId).toBe(hpB.cookie.get('sid_siswa'));
    expect((await state(hpB, sesi.id)).isi.langkah).toBe('KONFIRMASI');
  });

  it('token yang diubah admin langsung berlaku (SESI-05): token lama ditolak', async () => {
    const c = await data.buatSiswa(kelasId);
    await data.buatPeserta(sesi.id, c.id);
    const hpC = await data.perangkatSiswa(c.id);
    const lama = sesi.token;
    const baru = lama === '654321' ? '123456' : '654321';
    await prisma.sesiUjian.update({ where: { id: sesi.id }, data: { token: baru } });
    expect((await token(hpC, sesi.id, lama)).status).toBe(400);
    expect((await token(hpC, sesi.id, baru)).status).toBe(200);
  });

  it('siswa yang bukan peserta sesi mendapat 404', async () => {
    const luar = await data.buatSiswa(kelasId);
    const hp = await data.perangkatSiswa(luar.id);
    expect((await token(hp, sesi.id, sesi.token)).status).toBe(404);
    expect((await state(hp, sesi.id)).status).toBe(404);
  });
});

describe('ruang tunggu sebelum jam mulai (WAKTU-05)', () => {
  it('sebelum bukaMasuk: langkah BELUM_MULAI dan token ditolak 409', async () => {
    const sesi = await data.buatSesi(kelasId, { paketId, mulai: menitDariSekarang(30), selesai: menitDariSekarang(90), masukAwalMenit: 3 });
    const s = await data.buatSiswa(kelasId);
    await data.buatPeserta(sesi.id, s.id);
    const hp = await data.perangkatSiswa(s.id);
    const st = await state(hp, sesi.id);
    expect(st.isi.langkah).toBe('BELUM_MULAI');
    expect(st.isi.fase).toBe('BELUM_MULAI');
    expect((await token(hp, sesi.id, sesi.token)).status).toBe(409);
  });

  it('setelah bukaMasuk: token benar menghasilkan MENUNGGU, dan mulai dijawab 409 BELUM_MULAI', async () => {
    // Mulai 3 menit lagi, ruang tunggu dibuka 10 menit sebelumnya (sudah terbuka 7 menit).
    const sesi = await data.buatSesi(kelasId, { paketId, mulai: menitDariSekarang(3), selesai: menitDariSekarang(60), masukAwalMenit: 10 });
    const s = await data.buatSiswa(kelasId);
    const peserta = await data.buatPeserta(sesi.id, s.id);
    const hp = await data.perangkatSiswa(s.id);

    expect((await state(hp, sesi.id)).isi.langkah).toBe('TOKEN');
    expect((await token(hp, sesi.id, sesi.token)).status).toBe(200);

    const st = await state(hp, sesi.id);
    expect(st.isi.langkah).toBe('MENUNGGU');
    // Ruang tunggu hanya menerima ringkasan soal, tanpa isi soal.
    expect(st.isi.jumlahSoal).toBe(SOAL_CAMPURAN.length);
    expect(st.isi.adaHitungan).toBe(true);
    expect(st.isi.soal).toBeUndefined();

    const m = await mulaiUjian(hp, sesi.id);
    expect(m.status).toBe(409);
    expect(m.isi.kode).toBe('BELUM_MULAI');
    const p = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: peserta.id } });
    expect(p.jamMasuk).toBeNull();
    expect(p.kehadiran).toBe('BELUM');

    // Token yang dikirim lagi di ruang tunggu dianggap sudah benar.
    expect((await token(hp, sesi.id, 'apa-saja')).status).toBe(200);
  });
});
