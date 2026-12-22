import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Jo #10: aturan waktu di server (WAKTU-02..05). Jam sesi dibuat relatif ke jam nyata sekarang, dan sesi yang perlu
// fase DITUTUP memakai `ditutupAt` (ditutup admin), sehingga hasilnya tidak bergantung pada penjadwal yang mungkin
// sedang berjalan di server dev (penjadwal hanya menyentuh sesi terbuka yang sudah lewat batas kumpul).
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

import { getPengaturan } from '@/lib/settings';
import { GET as stateUjian } from '@/app/api/ujian/[sesiId]/route';
import { PUT as simpanJawaban } from '@/app/api/ujian/[sesiId]/jawaban/route';
import { POST as kumpul } from '@/app/api/ujian/[sesiId]/kumpul/route';
import { POST as mulai } from '@/app/api/ujian/[sesiId]/mulai/route';
import { DataUji, MENIT, Perangkat, SOAL_CAMPURAN, bacaJson, menitDariSekarang, params, permintaanJson, prisma } from './bantu';

const data = new DataUji('waktu');
let kelasId: number;
let paketId: number;
let soalPg: { id: number; opsi: { id: number }[] };
/** Toleransi edit global dari Pengaturan (dibaca saja, tidak diubah). */
let toleransiEdit: number;

const p = (sesiId: number) => params({ sesiId: String(sesiId) });
const state = async (hp: Perangkat, sesiId: number) => bacaJson(await hp.panggil(() => stateUjian(permintaanJson(`/api/ujian/${sesiId}`, 'GET'), p(sesiId))));
const jawab = async (hp: Perangkat, sesiId: number) =>
  bacaJson(await hp.panggil(() => simpanJawaban(permintaanJson(`/api/ujian/${sesiId}/jawaban`, 'PUT', { soalId: soalPg.id, isi: soalPg.opsi[0].id }), p(sesiId))));
const kumpulkan = async (hp: Perangkat, sesiId: number) => bacaJson(await hp.panggil(() => kumpul(permintaanJson(`/api/ujian/${sesiId}/kumpul`, 'POST'), p(sesiId))));
const mulaiUjian = async (hp: Perangkat, sesiId: number) => bacaJson(await hp.panggil(() => mulai(permintaanJson(`/api/ujian/${sesiId}/mulai`, 'POST'), p(sesiId))));

/** Peserta yang sudah memasukkan token dan mulai mengerjakan (jamMasuk terisi), dengan perangkat yang login. */
async function pesertaSudahMasuk(sesiId: number, jamMasuk: Date | null = menitDariSekarang(-60)) {
  const s = await data.buatSiswa(kelasId);
  const sid = await data.buatSesiLogin(s.id);
  const peserta = await data.buatPeserta(sesiId, s.id, { tokenLoginId: sid, jamMasuk, kehadiran: jamMasuk ? 'HADIR' : 'BELUM' });
  return { peserta, hp: new Perangkat({ sid_siswa: sid }) };
}

beforeAll(async () => {
  toleransiEdit = (await getPengaturan()).toleransiEditMenit;
  const sekolah = await data.buatSekolah();
  kelasId = sekolah.kelas.id;
  const paket = await data.buatPaket(sekolah, SOAL_CAMPURAN);
  paketId = paket.paket.id;
  soalPg = paket.soal[0];
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('toleransi edit dan kumpul (WAKTU-02, WAKTU-05)', () => {
  it('fase TOLERANSI_EDIT: jawaban masih diterima', async () => {
    // Toleransi edit efektif = min(global, toleransi kumpul sesi). Tanpa toleransi edit global, fase ini tidak ada.
    if (toleransiEdit < 1) return;
    const sesi = await data.buatSesi(kelasId, {
      paketId,
      mulai: menitDariSekarang(-60),
      selesai: new Date(Date.now() - 10_000),
      toleransiKumpulMenit: toleransiEdit + 30,
    });
    const { hp, peserta } = await pesertaSudahMasuk(sesi.id);
    const st = await state(hp, sesi.id);
    expect(st.isi.fase).toBe('TOLERANSI_EDIT');
    expect(st.isi.langkah).toBe('KERJAKAN');
    expect((await jawab(hp, sesi.id)).status).toBe(200);
    expect(await prisma.jawaban.count({ where: { pesertaId: peserta.id } })).toBe(1);
  });

  it('fase TOLERANSI_KUMPUL: jawaban ditolak 409 TERKUNCI, tetapi kumpul masih diterima', async () => {
    // Selesai sudah lewat toleransi edit, tetapi batas kumpul sesi (toleransi edit + 30 menit) masih jauh.
    const sesi = await data.buatSesi(kelasId, {
      paketId,
      mulai: menitDariSekarang(-90),
      selesai: menitDariSekarang(-(toleransiEdit + 1)),
      toleransiKumpulMenit: toleransiEdit + 30,
    });
    const { hp, peserta } = await pesertaSudahMasuk(sesi.id);
    const st = await state(hp, sesi.id);
    expect(st.isi.fase).toBe('TOLERANSI_KUMPUL');
    expect(st.isi.langkah).toBe('KERJAKAN');
    expect(st.isi.toleransi.kumpul).toBe(toleransiEdit + 30);
    expect(new Date(st.isi.waktu.batasKumpul).getTime() - new Date(st.isi.waktu.selesai).getTime()).toBe((toleransiEdit + 30) * MENIT);

    const j = await jawab(hp, sesi.id);
    expect(j.status).toBe(409);
    expect(j.isi.kode).toBe('TERKUNCI');
    expect(await prisma.jawaban.count({ where: { pesertaId: peserta.id } })).toBe(0);

    const k = await kumpulkan(hp, sesi.id);
    expect(k.status).toBe(200);
    expect((await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: peserta.id } })).caraKumpul).toBe('MANUAL');
    expect((await state(hp, sesi.id)).isi.langkah).toBe('SELESAI');
  });

  it('WAKTU-04: siswa yang belum mulai tidak bisa masuk setelah jam selesai (langkah TERTUTUP)', async () => {
    const sesi = await data.buatSesi(kelasId, {
      paketId,
      mulai: menitDariSekarang(-90),
      selesai: menitDariSekarang(-(toleransiEdit + 1)),
      toleransiKumpulMenit: toleransiEdit + 30,
    });
    const { hp, peserta } = await pesertaSudahMasuk(sesi.id, null);
    expect((await state(hp, sesi.id)).isi.langkah).toBe('TERTUTUP');
    expect((await mulaiUjian(hp, sesi.id)).status).toBe(409);
    expect((await kumpulkan(hp, sesi.id)).status).toBe(409);
    expect((await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: peserta.id } })).jamMasuk).toBeNull();
  });

  it('sesi DITUTUP: jawaban dan kumpul ditolak 409, langkah TERTUTUP', async () => {
    const sesi = await data.buatSesi(kelasId, {
      paketId,
      mulai: menitDariSekarang(-120),
      selesai: menitDariSekarang(-60),
      ditutupAt: menitDariSekarang(-50),
    });
    const { hp, peserta } = await pesertaSudahMasuk(sesi.id, menitDariSekarang(-110));
    const st = await state(hp, sesi.id);
    expect(st.isi.fase).toBe('DITUTUP');
    expect(st.isi.langkah).toBe('TERTUTUP');
    expect(st.isi.soal).toBeUndefined();
    expect((await jawab(hp, sesi.id)).status).toBe(409);
    expect((await kumpulkan(hp, sesi.id)).status).toBe(409);
    expect((await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: peserta.id } })).jamKumpul).toBeNull();
  });

  it('terlambat: mulai setelah batas terlambat dicatat TERLAMBAT', async () => {
    const sesi = await data.buatSesi(kelasId, { paketId, mulai: menitDariSekarang(-20), selesai: menitDariSekarang(60), batasTerlambatMenit: 10 });
    const s = await data.buatSiswa(kelasId);
    const sid = await data.buatSesiLogin(s.id);
    await data.buatPeserta(sesi.id, s.id, { tokenLoginId: sid });
    const hp = new Perangkat({ sid_siswa: sid });
    expect((await state(hp, sesi.id)).isi.langkah).toBe('KONFIRMASI');
    const m = await mulaiUjian(hp, sesi.id);
    expect(m.status).toBe(200);
    expect(m.isi.kehadiran).toBe('TERLAMBAT');
  });
});

// Saran #4: kumpul otomatis dari perangkat (`{ otomatis: true }`) hanya dicatat OTOMATIS di masa toleransi kumpul.
describe('kumpul otomatis dari perangkat (Saran #4)', () => {
  const kumpulOtomatis = async (hp: Perangkat, sesiId: number) =>
    bacaJson(await hp.panggil(() => kumpul(permintaanJson(`/api/ujian/${sesiId}/kumpul`, 'POST', { otomatis: true }), p(sesiId))));

  it('otomatis: true di TOLERANSI_KUMPUL → caraKumpul OTOMATIS dan log KUMPUL_OTOMATIS tepat satu', async () => {
    const sesi = await data.buatSesi(kelasId, {
      paketId,
      mulai: menitDariSekarang(-90),
      selesai: menitDariSekarang(-(toleransiEdit + 1)),
      toleransiKumpulMenit: toleransiEdit + 30,
    });
    const { hp, peserta } = await pesertaSudahMasuk(sesi.id);
    const r = await kumpulOtomatis(hp, sesi.id);
    expect(r.status).toBe(200);
    const ps = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: peserta.id } });
    expect(ps.caraKumpul).toBe('OTOMATIS');
    expect(ps.jamKumpul!.toISOString()).toBe(r.isi.jamKumpul);
    expect(await prisma.logAktivitas.count({ where: { kode: 'KUMPUL_OTOMATIS', pesertaId: peserta.id } })).toBe(1);
    expect(await prisma.logAktivitas.count({ where: { kode: 'KUMPUL_MANUAL', pesertaId: peserta.id } })).toBe(0);
  });

  it('tanpa body di TOLERANSI_KUMPUL tetap MANUAL', async () => {
    const sesi = await data.buatSesi(kelasId, {
      paketId,
      mulai: menitDariSekarang(-90),
      selesai: menitDariSekarang(-(toleransiEdit + 1)),
      toleransiKumpulMenit: toleransiEdit + 30,
    });
    const { hp, peserta } = await pesertaSudahMasuk(sesi.id);
    expect((await kumpulkan(hp, sesi.id)).status).toBe(200);
    expect((await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: peserta.id } })).caraKumpul).toBe('MANUAL');
    expect(await prisma.logAktivitas.count({ where: { kode: 'KUMPUL_OTOMATIS', pesertaId: peserta.id } })).toBe(0);
  });

  it('otomatis: true saat masih BERLANGSUNG tetap dicatat MANUAL (perangkat hanya otomatis di toleransi kumpul)', async () => {
    const sesi = await data.buatSesi(kelasId, { paketId, mulai: menitDariSekarang(-30), selesai: menitDariSekarang(60) });
    const { hp, peserta } = await pesertaSudahMasuk(sesi.id);
    expect((await kumpulOtomatis(hp, sesi.id)).status).toBe(200);
    expect((await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: peserta.id } })).caraKumpul).toBe('MANUAL');
  });
});
