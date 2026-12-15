import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Jo #10: kehadiran siswa ruang tunggu (ABS-01, Konsep Jo 15 Des 2026). Dengan `batasTerlambatMenit = 0`, siswa yang
// sudah memasukkan token di ruang tunggu sebelum jam mulai tetap HADIR walau `mulai` baru tiba setelah jam mulai.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

import { GET as stateUjian } from '@/app/api/ujian/[sesiId]/route';
import { POST as mulai } from '@/app/api/ujian/[sesiId]/mulai/route';
import { POST as kirimToken } from '@/app/api/ujian/[sesiId]/token/route';
import { DataUji, Perangkat, SOAL_CAMPURAN, bacaJson, menitDariSekarang, params, permintaanJson, prisma } from './bantu';

const data = new DataUji('ruangtunggu');
let sesi: { id: number; token: string };
let kelasId: number;

const p = () => params({ sesiId: String(sesi.id) });
const state = async (hp: Perangkat) => bacaJson(await hp.panggil(() => stateUjian(permintaanJson(`/api/ujian/${sesi.id}`, 'GET'), p())));
const token = async (hp: Perangkat, t: string) =>
  bacaJson(await hp.panggil(() => kirimToken(permintaanJson(`/api/ujian/${sesi.id}/token`, 'POST', { token: t }), p())));
const mulaiUjian = async (hp: Perangkat) => bacaJson(await hp.panggil(() => mulai(permintaanJson(`/api/ujian/${sesi.id}/mulai`, 'POST'), p())));
const peserta = (id: number) => prisma.pesertaSesi.findUniqueOrThrow({ where: { id } });
const jeda = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  const sekolah = await data.buatSekolah();
  kelasId = sekolah.kelas.id;
  const paketId = (await data.buatPaket(sekolah, SOAL_CAMPURAN)).paket.id;
  // Mulai 2 menit lagi, ruang tunggu sudah dibuka, tanpa batas terlambat.
  sesi = await data.buatSesi(kelasId, { paketId, mulai: menitDariSekarang(2), selesai: menitDariSekarang(60), masukAwalMenit: 10, batasTerlambatMenit: 0 });
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('kehadiran siswa ruang tunggu (ABS-01)', () => {
  let siswaA: { id: number };
  let pesertaA: { id: number };
  let hpA: Perangkat;
  let jamRuangTunggu: Date;

  it('token benar di ruang tunggu (MENUNGGU) mencatat masukRuangTungguAt', async () => {
    siswaA = await data.buatSiswa(kelasId);
    pesertaA = await data.buatPeserta(sesi.id, siswaA.id);
    hpA = await data.perangkatSiswa(siswaA.id);
    expect((await state(hpA)).isi.langkah).toBe('TOKEN');
    expect((await peserta(pesertaA.id)).masukRuangTungguAt).toBeNull();

    const sebelum = Date.now();
    expect((await token(hpA, sesi.token)).status).toBe(200);
    const sesudah = Date.now();
    expect((await state(hpA)).isi.langkah).toBe('MENUNGGU');

    const ps = await peserta(pesertaA.id);
    expect(ps.masukRuangTungguAt).not.toBeNull();
    expect(ps.masukRuangTungguAt!.getTime()).toBeGreaterThanOrEqual(sebelum);
    expect(ps.masukRuangTungguAt!.getTime()).toBeLessThanOrEqual(sesudah);
    expect(ps.tokenLoginId).toBe(hpA.cookie.get('sid_siswa'));
    jamRuangTunggu = ps.masukRuangTungguAt!;
  });

  it('token kedua kali (perangkat yang sama, lalu setelah login ulang) tidak mengubah jam ruang tunggu pertama', async () => {
    await jeda(20);
    // Perangkat yang sama di langkah MENUNGGU: token dianggap sudah benar, tidak ada yang berubah.
    expect((await token(hpA, sesi.token)).status).toBe(200);
    expect((await peserta(pesertaA.id)).masukRuangTungguAt).toEqual(jamRuangTunggu);

    // Login ulang: token harus dimasukkan lagi (langkah TOKEN), tetapi jam ruang tunggu pertama dipertahankan.
    hpA = await data.perangkatSiswa(siswaA.id);
    expect((await state(hpA)).isi.langkah).toBe('TOKEN');
    expect((await token(hpA, sesi.token)).status).toBe(200);
    const ps = await peserta(pesertaA.id);
    expect(ps.masukRuangTungguAt).toEqual(jamRuangTunggu);
    expect(ps.tokenLoginId).toBe(hpA.cookie.get('sid_siswa'));
    expect((await state(hpA)).isi.langkah).toBe('MENUNGGU');
  });

  it('setelah jam mulai: siswa ruang tunggu HADIR, siswa yang baru datang TERLAMBAT (batas 0)', async () => {
    // Jam mulai sesi fixture digeser ke jam ruang tunggu siswa A (sudah lewat), lalu ditunggu sebentar agar
    // `mulai` pasti tiba setelah jam mulai. Tanpa ruang tunggu, batas 0 berarti TERLAMBAT.
    await prisma.sesiUjian.update({ where: { id: sesi.id }, data: { mulai: jamRuangTunggu } });
    await jeda(20);

    const stA = await state(hpA);
    expect(stA.isi.fase).toBe('BERLANGSUNG');
    expect(stA.isi.langkah).toBe('KONFIRMASI');
    const mA = await mulaiUjian(hpA);
    expect(mA.status).toBe(200);
    expect(mA.isi).toEqual({ ok: true, kehadiran: 'HADIR' });
    const psA = await peserta(pesertaA.id);
    expect(psA.kehadiran).toBe('HADIR');
    expect(psA.jamMasuk!.getTime()).toBeGreaterThan(jamRuangTunggu.getTime());

    // Siswa lain memasukkan token setelah jam mulai: tidak tercatat di ruang tunggu.
    const b = await data.buatSiswa(kelasId);
    const pesertaB = await data.buatPeserta(sesi.id, b.id);
    const hpB = await data.perangkatSiswa(b.id);
    expect((await token(hpB, sesi.token)).status).toBe(200);
    expect((await peserta(pesertaB.id)).masukRuangTungguAt).toBeNull();
    const mB = await mulaiUjian(hpB);
    expect(mB.status).toBe(200);
    expect(mB.isi).toEqual({ ok: true, kehadiran: 'TERLAMBAT' });
    expect((await peserta(pesertaB.id)).kehadiran).toBe('TERLAMBAT');

    // Langkah KERJAKAN tetap mengirim soal (dari cache per paket) untuk keduanya.
    for (const hp of [hpA, hpB]) {
      const st = await state(hp);
      expect(st.isi.langkah).toBe('KERJAKAN');
      expect(st.isi.soal).toHaveLength(SOAL_CAMPURAN.length);
    }
  });
});
