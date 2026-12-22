import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Jo #10: alur ujian normal (token → konfirmasi → mulai → simpan jawaban → kumpul) dan kunci layar pelanggaran (Jo #4/#7).
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

import { KUNCI_RINGAN_MENIT } from '@/lib/kunciLayar';
import { GET as stateUjian } from '@/app/api/ujian/[sesiId]/route';
import { POST as detak } from '@/app/api/ujian/[sesiId]/detak/route';
import { PUT as simpanJawaban } from '@/app/api/ujian/[sesiId]/jawaban/route';
import { POST as kumpul } from '@/app/api/ujian/[sesiId]/kumpul/route';
import { POST as mulai } from '@/app/api/ujian/[sesiId]/mulai/route';
import { POST as peristiwa } from '@/app/api/ujian/[sesiId]/peristiwa/route';
import { POST as kirimToken } from '@/app/api/ujian/[sesiId]/token/route';
import { DataUji, MENIT, PENANDA_RAHASIA, Perangkat, SOAL_CAMPURAN, bacaJson, menitDariSekarang, params, permintaanJson, prisma } from './bantu';

const data = new DataUji('alur');
let kelasId: number;
let sesi: { id: number; token: string };
let soal: Awaited<ReturnType<DataUji['buatPaket']>>['soal'];

const jalur = (akhir = '') => `/api/ujian/${sesi.id}${akhir}`;
const p = () => params({ sesiId: String(sesi.id) });
const state = async (hp: Perangkat) => bacaJson(await hp.panggil(() => stateUjian(permintaanJson(jalur(), 'GET'), p())));
const token = async (hp: Perangkat, t: string) => bacaJson(await hp.panggil(() => kirimToken(permintaanJson(jalur('/token'), 'POST', { token: t }), p())));
const mulaiUjian = async (hp: Perangkat) => bacaJson(await hp.panggil(() => mulai(permintaanJson(jalur('/mulai'), 'POST'), p())));
const jawab = async (hp: Perangkat, body: unknown) => bacaJson(await hp.panggil(() => simpanJawaban(permintaanJson(jalur('/jawaban'), 'PUT', body), p())));
const kumpulkan = async (hp: Perangkat) => bacaJson(await hp.panggil(() => kumpul(permintaanJson(jalur('/kumpul'), 'POST'), p())));
const kirimPeristiwa = async (hp: Perangkat, body: unknown) => bacaJson(await hp.panggil(() => peristiwa(permintaanJson(jalur('/peristiwa'), 'POST', body), p())));

/** Peserta yang sudah masuk token, siap di langkah KONFIRMASI. */
async function pesertaSiapKonfirmasi() {
  const s = await data.buatSiswa(kelasId);
  const peserta = await data.buatPeserta(sesi.id, s.id);
  const hp = await data.perangkatSiswa(s.id);
  expect((await token(hp, sesi.token)).status).toBe(200);
  return { siswa: s, peserta, hp };
}

beforeAll(async () => {
  const sekolah = await data.buatSekolah();
  kelasId = sekolah.kelas.id;
  const paket = await data.buatPaket(sekolah, SOAL_CAMPURAN);
  soal = paket.soal;
  sesi = await data.buatSesi(kelasId, { paketId: paket.paket.id, mulai: menitDariSekarang(-5), selesai: menitDariSekarang(60) });
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('alur ujian normal', () => {
  let hp: Perangkat;
  let pesertaId: number;
  let siswaId: number;
  const [pg, pgk, bs, esai, hitungan] = [0, 1, 2, 3, 4];

  beforeAll(async () => {
    const s = await data.buatSiswa(kelasId);
    siswaId = s.id;
    pesertaId = (await data.buatPeserta(sesi.id, s.id)).id;
    hp = await data.perangkatSiswa(s.id);
  });

  it('token benar → KONFIRMASI dengan ringkasan soal, tanpa isi soal', async () => {
    expect((await state(hp)).isi.langkah).toBe('TOKEN');
    expect((await token(hp, sesi.token)).status).toBe(200);
    const st = await state(hp);
    expect(st.isi.langkah).toBe('KONFIRMASI');
    expect(st.isi.fase).toBe('BERLANGSUNG');
    expect(st.isi.jumlahSoal).toBe(SOAL_CAMPURAN.length);
    expect(st.isi.adaHitungan).toBe(true);
    expect(st.isi.soal).toBeUndefined();
  });

  it('jawaban sebelum mulai ditolak 409', async () => {
    const r = await jawab(hp, { soalId: soal[pg].id, isi: soal[pg].opsi[1].id });
    expect(r.status).toBe(409);
    expect(await prisma.jawaban.count({ where: { pesertaId } })).toBe(0);
  });

  it('mulai → KERJAKAN, kehadiran HADIR, jamMasuk terisi, log MASUK_UJIAN', async () => {
    const m = await mulaiUjian(hp);
    expect(m.status).toBe(200);
    expect(m.isi).toEqual({ ok: true, kehadiran: 'HADIR' });
    const ps = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: pesertaId } });
    expect(ps.jamMasuk).not.toBeNull();
    expect(ps.kehadiran).toBe('HADIR');
    expect(await prisma.logAktivitas.count({ where: { kode: 'MASUK_UJIAN', pesertaId } })).toBe(1);
    // Mulai kedua tidak mengubah apa pun.
    expect((await mulaiUjian(hp)).status).toBe(200);
    expect(await prisma.logAktivitas.count({ where: { kode: 'MASUK_UJIAN', pesertaId } })).toBe(1);
  });

  it('GET saat KERJAKAN mengirim soal dan opsi, tetapi tidak pernah kunci jawaban atau pedoman', async () => {
    const st = await state(hp);
    expect(st.isi.langkah).toBe('KERJAKAN');
    expect(st.isi.soal).toHaveLength(SOAL_CAMPURAN.length);
    expect(st.teks).not.toContain('"benar"');
    expect(st.teks).not.toContain('pedoman');
    expect(st.teks).not.toContain(PENANDA_RAHASIA);
    expect(st.teks).not.toContain('"bobot"');
    for (const s of st.isi.soal) {
      for (const o of s.opsi) expect(Object.keys(o).sort()).toEqual(['id', 'teks']);
    }
    // Opsi berisi himpunan yang sama dengan paket, dan urutannya tetap sama setelah reload (deterministik per seed).
    const pgDiterima = st.isi.soal.find((s: { id: number }) => s.id === soal[pg].id);
    expect(pgDiterima.opsi.map((o: { id: number }) => o.id).sort()).toEqual(soal[pg].opsi.map((o) => o.id).sort());
    const ulang = await state(hp);
    expect(ulang.isi.soal).toEqual(st.isi.soal);
    expect(st.isi.jawaban).toEqual({});
  });

  it('simpan satu item (PUT jawaban) tersimpan di tabel Jawaban', async () => {
    const r = await jawab(hp, { soalId: soal[pg].id, isi: soal[pg].opsi[1].id, ragu: true });
    expect(r.status).toBe(200);
    expect(r.isi.disimpan).toEqual([soal[pg].id]);
    const j = await prisma.jawaban.findUniqueOrThrow({ where: { pesertaId_soalId: { pesertaId, soalId: soal[pg].id } } });
    expect(j.isi).toBe(soal[pg].opsi[1].id);
    expect(j.ragu).toBe(true);
  });

  it('simpan antrean {items: [...]}: semua tipe tersimpan, item tidak sah dilewati, duplikat memakai yang terakhir', async () => {
    const items = [
      { soalId: soal[pgk].id, isi: [soal[pgk].opsi[0].id, soal[pgk].opsi[2].id] },
      { soalId: soal[bs].id, isi: soal[bs].opsi[0].id },
      { soalId: soal[esai].id, isi: 'Jawaban esai pertama' },
      { soalId: soal[esai].id, isi: 'Jawaban esai terakhir' },
      // Opsi milik soal lain: tidak sah, dilewati tanpa menggagalkan item lain.
      { soalId: soal[hitungan].id, isi: soal[pg].opsi[0].id },
      // Soal yang tidak ada di paket: dilewati.
      { soalId: 2_000_000_000, isi: 1 },
      // Mengosongkan jawaban PG dari langkah sebelumnya.
      { soalId: soal[pg].id, isi: null },
    ];
    const r = await jawab(hp, { items });
    expect(r.status).toBe(200);
    expect([...r.isi.disimpan].sort((a: number, b: number) => a - b)).toEqual([soal[pg].id, soal[pgk].id, soal[bs].id, soal[esai].id].sort((a, b) => a - b));

    const baris = await prisma.jawaban.findMany({ where: { pesertaId } });
    const isi = Object.fromEntries(baris.map((b) => [b.soalId, b.isi]));
    expect(isi[soal[pgk].id]).toEqual([soal[pgk].opsi[0].id, soal[pgk].opsi[2].id]);
    expect(isi[soal[bs].id]).toBe(soal[bs].opsi[0].id);
    expect(isi[soal[esai].id]).toBe('Jawaban esai terakhir');
    expect(isi[soal[pg].id]).toBeNull();
    expect(isi[soal[hitungan].id]).toBeUndefined();

    // Jawaban tampil kembali di GET (setelah reload).
    const st = await state(hp);
    expect(st.isi.jawaban[soal[esai].id]).toEqual({ isi: 'Jawaban esai terakhir', ragu: false });
  });

  it('simpan jawaban tidak dicatat di log aktivitas (log minimal Jo #5)', async () => {
    expect(await prisma.logAktivitas.count({ where: { pesertaId, kode: { in: ['JAWABAN_DISIMPAN', 'JAWABAN_DITOLAK_WAKTU'] } } })).toBe(0);
  });

  it('detak memperbarui lastSeen dan mengirim langkah KERJAKAN', async () => {
    await prisma.pesertaSesi.update({ where: { id: pesertaId }, data: { lastSeen: new Date(Date.now() - 10 * MENIT) } });
    const r = await bacaJson(await hp.panggil(() => detak(permintaanJson(jalur('/detak'), 'POST'), p())));
    expect(r.status).toBe(200);
    expect(r.isi.langkah).toBe('KERJAKAN');
    expect(r.isi.jamKumpul).toBeNull();
    const ps = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: pesertaId } });
    expect(ps.lastSeen!.getTime()).toBeGreaterThan(Date.now() - MENIT);
  });

  it('kumpul → SELESAI, caraKumpul MANUAL, log KUMPUL_MANUAL tepat satu', async () => {
    const r = await kumpulkan(hp);
    expect(r.status).toBe(200);
    const ps = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: pesertaId } });
    expect(ps.jamKumpul!.toISOString()).toBe(r.isi.jamKumpul);
    expect(ps.caraKumpul).toBe('MANUAL');
    const st = await state(hp);
    expect(st.isi.langkah).toBe('SELESAI');
    expect(st.isi.soal).toBeUndefined();

    // Kumpul kedua menjawab jam yang sama dan tidak menambah log.
    const lagi = await kumpulkan(hp);
    expect(lagi.status).toBe(200);
    expect(lagi.isi.jamKumpul).toBe(r.isi.jamKumpul);
    expect(await prisma.logAktivitas.count({ where: { kode: 'KUMPUL_MANUAL', pesertaId } })).toBe(1);
    expect(await prisma.logAktivitas.count({ where: { kode: 'KUMPUL_MANUAL', aktorId: String(siswaId) } })).toBe(1);
  });

  it('setelah kumpul, jawaban ditolak 409 SUDAH_KUMPUL', async () => {
    const r = await jawab(hp, { soalId: soal[bs].id, isi: soal[bs].opsi[1].id });
    expect(r.status).toBe(409);
    expect(r.isi.kode).toBe('SUDAH_KUMPUL');
    const j = await prisma.jawaban.findUniqueOrThrow({ where: { pesertaId_soalId: { pesertaId, soalId: soal[bs].id } } });
    expect(j.isi).toBe(soal[bs].opsi[0].id);
  });
});

describe('kunci layar pelanggaran (Jo #4/#7)', () => {
  let hp: Perangkat;
  let pesertaId: number;

  beforeAll(async () => {
    const siap = await pesertaSiapKonfirmasi();
    hp = siap.hp;
    pesertaId = siap.peserta.id;
  });

  it('peristiwa sebelum mulai tidak dihitung', async () => {
    const r = await kirimPeristiwa(hp, { kode: 'KELUAR_TAB' });
    expect(r.status).toBe(200);
    expect(r.isi.pelanggaran).toBe(0);
    expect((await mulaiUjian(hp)).status).toBe(200);
  });

  it('kode peristiwa yang tidak dikenal ditolak 400', async () => {
    expect((await kirimPeristiwa(hp, { kode: 'BUKAN_KODE' })).status).toBe(400);
  });

  it('KELUAR_TAB lalu KEMBALI_TAB: pelanggaran naik, layar terkunci, jawaban dibalas 423 TERKUNCI_PELANGGARAN', async () => {
    const sebelum = Date.now();
    const keluar = await kirimPeristiwa(hp, { kode: 'KELUAR_TAB', data: { jenis: 'visibilitas' } });
    expect(keluar.status).toBe(200);
    expect(keluar.isi.pelanggaran).toBe(1);
    expect(keluar.isi.terkunciSampai).not.toBeNull();

    const kembali = await kirimPeristiwa(hp, { kode: 'KEMBALI_TAB', data: { durasiDetik: 3 } });
    expect(kembali.status).toBe(200);
    const ps = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: pesertaId } });
    expect(ps.pelanggaran).toBe(1);
    expect(ps.sedangKeluarSejak).toBeNull();
    expect(ps.sirine).toBe(false);
    // Pelanggaran ke-1: kunci 1 menit, dihitung ulang sejak kembali.
    expect(ps.terkunciSampai!.getTime()).toBeGreaterThanOrEqual(sebelum + KUNCI_RINGAN_MENIT * MENIT - 1_000);
    expect(ps.terkunciSampai!.getTime()).toBeLessThanOrEqual(Date.now() + KUNCI_RINGAN_MENIT * MENIT + 1_000);
    expect(kembali.isi.terkunciSampai).toBe(ps.terkunciSampai!.toISOString());
    expect(await prisma.logAktivitas.count({ where: { pesertaId, kode: 'KELUAR_TAB' } })).toBe(1);

    const r = await jawab(hp, { soalId: soal[0].id, isi: soal[0].opsi[0].id });
    expect(r.status).toBe(423);
    expect(r.isi.kode).toBe('TERKUNCI_PELANGGARAN');
    expect(r.isi.terkunciSampai).toBe(ps.terkunciSampai!.toISOString());
    expect(await prisma.jawaban.count({ where: { pesertaId } })).toBe(0);

    // Kunci tetap terbaca setelah reload.
    expect((await state(hp)).isi.terkunciSampai).toBe(ps.terkunciSampai!.toISOString());
  });

  it('pindah tab selama layar terkunci tidak dihitung sebagai pelanggaran baru', async () => {
    const r = await kirimPeristiwa(hp, { kode: 'KELUAR_TAB' });
    expect(r.status).toBe(200);
    expect(r.isi.pelanggaran).toBe(1);
    await kirimPeristiwa(hp, { kode: 'KEMBALI_TAB' });
    expect((await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: pesertaId } })).pelanggaran).toBe(1);
  });

  it('setelah kunci berakhir, jawaban diterima lagi', async () => {
    await prisma.pesertaSesi.update({ where: { id: pesertaId }, data: { terkunciSampai: new Date(Date.now() - 1_000) } });
    const r = await jawab(hp, { soalId: soal[0].id, isi: soal[0].opsi[0].id });
    expect(r.status).toBe(200);
    expect(await prisma.jawaban.count({ where: { pesertaId } })).toBe(1);
  });

  it('pelanggaran ke-3 menandai sirine di Pantau dan mengunci 5 menit', async () => {
    for (const urutan of [2, 3]) {
      await prisma.pesertaSesi.update({ where: { id: pesertaId }, data: { terkunciSampai: new Date(Date.now() - 1_000) } });
      const r = await kirimPeristiwa(hp, { kode: 'KELUAR_TAB' });
      expect(r.isi.pelanggaran).toBe(urutan);
      await kirimPeristiwa(hp, { kode: 'KEMBALI_TAB' });
    }
    const ps = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: pesertaId } });
    expect(ps.pelanggaran).toBe(3);
    expect(ps.sirine).toBe(true);
    expect(ps.terkunciSampai!.getTime()).toBeGreaterThan(Date.now() + 4 * MENIT);
  });
});
