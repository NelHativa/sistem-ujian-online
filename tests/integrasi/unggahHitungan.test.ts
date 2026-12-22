import { existsSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Jo #10: unggah foto lembar hitungan (Jo #2). File ditulis ke folder sementara, bukan `data/uploads/` repo:
// `UPLOAD_DIR` diisi sebelum modul penyimpanan dimuat (FOLDER_DASAR dibaca sekali saat modul dimuat).
const folderUji = await vi.hoisted(async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const p = await import('node:path');
  const folder = fs.mkdtempSync(p.join(os.tmpdir(), 'ujian-integrasi-unggah-'));
  process.env.UPLOAD_DIR = folder;
  return folder;
});
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

import { FOLDER_DASAR } from '@/lib/penyimpanan';
import { getPengaturan } from '@/lib/settings';
import { POST as kumpul } from '@/app/api/ujian/[sesiId]/kumpul/route';
import { DELETE as hapusLampiran, GET as unduhLampiran } from '@/app/api/ujian/[sesiId]/lampiran/[id]/route';
import { GET as daftarLampiran, POST as unggahLampiran } from '@/app/api/ujian/[sesiId]/lampiran/route';
import { DataUji, PNG_KECIL, Perangkat, SOAL_CAMPURAN, bacaJson, menitDariSekarang, params, permintaanForm, permintaanJson, prisma } from './bantu';

const data = new DataUji('unggah');
let kelasId: number;
let paketHitungan: number;
let paketTanpaHitungan: number;
let toleransiEdit: number;

const p = (sesiId: number) => params({ sesiId: String(sesiId) });
const formFile = (isi: Uint8Array<ArrayBuffer>, nama: string, type = 'image/png') => {
  const f = new FormData();
  f.append('file', new File([isi], nama, { type }));
  return f;
};
const unggah = async (hp: Perangkat, sesiId: number, isi: Uint8Array<ArrayBuffer> = PNG_KECIL, nama = 'hitungan.png') =>
  bacaJson(await hp.panggil(() => unggahLampiran(permintaanForm(`/api/ujian/${sesiId}/lampiran`, formFile(isi, nama)), p(sesiId))));
const daftar = async (hp: Perangkat, sesiId: number) => bacaJson(await hp.panggil(() => daftarLampiran(permintaanJson(`/api/ujian/${sesiId}/lampiran`, 'GET'), p(sesiId))));
const kumpulkan = async (hp: Perangkat, sesiId: number) => bacaJson(await hp.panggil(() => kumpul(permintaanJson(`/api/ujian/${sesiId}/kumpul`, 'POST'), p(sesiId))));
const folderLampiran = (sesiId: number) => path.join(folderUji, 'lampiran', String(sesiId));
const isiFolder = (sesiId: number) => (existsSync(folderLampiran(sesiId)) ? readdirSync(folderLampiran(sesiId)) : []);

/** Peserta yang sudah masuk ujian (jamMasuk terisi); `jamKumpul` untuk peserta yang sudah selesai. */
async function peserta(sesiId: number, jamKumpul: Date | null = null) {
  const s = await data.buatSiswa(kelasId);
  const sid = await data.buatSesiLogin(s.id);
  const ps = await data.buatPeserta(sesiId, s.id, { tokenLoginId: sid, jamMasuk: menitDariSekarang(-30), kehadiran: 'HADIR', jamKumpul, caraKumpul: jamKumpul ? 'MANUAL' : null });
  return { peserta: ps, hp: new Perangkat({ sid_siswa: sid }) };
}

beforeAll(async () => {
  toleransiEdit = (await getPengaturan()).toleransiEditMenit;
  const sekolah = await data.buatSekolah();
  kelasId = sekolah.kelas.id;
  paketHitungan = (await data.buatPaket(sekolah, SOAL_CAMPURAN)).paket.id;
  // Saran #3: panel unggah mengikuti sakelar paket. buatPaket() menulis soal langsung ke DB (tanpa route), jadi sakelarnya dinyalakan di sini.
  await prisma.paketSoal.update({ where: { id: paketHitungan }, data: { fotoHitungan: true } });
  paketTanpaHitungan = (await data.buatPaket(sekolah, SOAL_CAMPURAN.filter((s) => !s.hitungan))).paket.id;
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
  rmSync(folderUji, { recursive: true, force: true });
});

it('folder unggahan mengarah ke folder sementara, bukan data/uploads repo', () => {
  expect(FOLDER_DASAR).toBe(folderUji);
  expect(FOLDER_DASAR.startsWith(path.resolve(process.cwd(), 'data'))).toBe(false);
});

describe('unggah lembar hitungan di dalam jendela', () => {
  let sesiId: number;
  let hp: Perangkat;
  let pesertaId: number;

  beforeAll(async () => {
    sesiId = (await data.buatSesi(kelasId, { paketId: paketHitungan, mulai: menitDariSekarang(-30), selesai: menitDariSekarang(60) })).id;
    const ps = await peserta(sesiId);
    hp = ps.hp;
    pesertaId = ps.peserta.id;
  });

  it('sebelum kumpul: status BELUM_SELESAI dan unggahan ditolak 409', async () => {
    const d = await daftar(hp, sesiId);
    expect(d.isi).toMatchObject({ perlu: true, status: 'BELUM_SELESAI', bolehUnggah: false });
    const r = await unggah(hp, sesiId);
    expect(r.status).toBe(409);
    expect(r.isi.kode).toBe('BELUM_SELESAI');
    expect(isiFolder(sesiId)).toEqual([]);
  });

  it('setelah kumpul: PNG kecil yang sah diterima, tersimpan di DB dan di folder sementara, bisa diunduh lagi', async () => {
    expect((await kumpulkan(hp, sesiId)).status).toBe(200);
    expect((await daftar(hp, sesiId)).isi).toMatchObject({ status: 'TERBUKA', bolehUnggah: true });

    const r = await unggah(hp, sesiId, PNG_KECIL, 'foto/../hitungan saya.png');
    expect(r.status).toBe(200);
    expect(r.isi.lampiran).toMatchObject({ mime: 'image/png', ukuran: PNG_KECIL.length, namaAsli: 'hitungan saya.png' });

    const baris = await prisma.lampiranHitungan.findUniqueOrThrow({ where: { id: r.isi.lampiran.id } });
    expect(baris.pesertaId).toBe(pesertaId);
    expect(baris.namaFile).toMatch(/^[a-f0-9]{32}\.png$/);
    expect(isiFolder(sesiId)).toEqual([baris.namaFile]);

    const unduh = await hp.panggil(() =>
      unduhLampiran(permintaanJson(`/api/ujian/${sesiId}/lampiran/${baris.id}`, 'GET'), params({ sesiId: String(sesiId), id: String(baris.id) })),
    );
    expect(unduh.status).toBe(200);
    expect(unduh.headers.get('content-type')).toBe('image/png');
    expect(new Uint8Array(await unduh.arrayBuffer())).toEqual(PNG_KECIL);
  });

  it('file berekstensi .png tetapi isinya bukan PNG ditolak 400', async () => {
    const palsu = new TextEncoder().encode('ini bukan gambar, hanya teks biasa');
    const r = await unggah(hp, sesiId, palsu, 'palsu.png');
    expect(r.status).toBe(400);
    expect(r.isi.pesan).toMatch(/Format file/);
    expect(await prisma.lampiranHitungan.count({ where: { pesertaId } })).toBe(1);
    expect(isiFolder(sesiId)).toHaveLength(1);
  });

  it('tanpa batas jumlah file per peserta (Saran #6): 6 file berturut-turut diterima', async () => {
    const sebelum = await prisma.lampiranHitungan.count({ where: { pesertaId } });
    for (let i = 0; i < 6; i++) expect((await unggah(hp, sesiId)).status).toBe(200);
    expect(await prisma.lampiranHitungan.count({ where: { pesertaId } })).toBe(sebelum + 6);
    expect(isiFolder(sesiId)).toHaveLength(sebelum + 6);
  });

  it('hapus lampiran sendiri selama jendela terbuka menghapus baris dan filenya', async () => {
    const l = await prisma.lampiranHitungan.findFirstOrThrow({ where: { pesertaId } });
    const r = await hp.panggil(() =>
      hapusLampiran(permintaanJson(`/api/ujian/${sesiId}/lampiran/${l.id}`, 'DELETE'), params({ sesiId: String(sesiId), id: String(l.id) })),
    );
    expect(r.status).toBe(200);
    expect(await prisma.lampiranHitungan.findUnique({ where: { id: l.id } })).toBeNull();
    expect(isiFolder(sesiId)).not.toContain(l.namaFile);
  });

  it('lampiran peserta lain tidak bisa diunduh (404)', async () => {
    const l = await prisma.lampiranHitungan.findFirstOrThrow({ where: { pesertaId } });
    const lain = await peserta(sesiId, new Date());
    const r = await lain.hp.panggil(() =>
      unduhLampiran(permintaanJson(`/api/ujian/${sesiId}/lampiran/${l.id}`, 'GET'), params({ sesiId: String(sesiId), id: String(l.id) })),
    );
    expect(r.status).toBe(404);
  });
});

describe('unggah lembar hitungan di luar jendela', () => {
  it('durasi unggah per sesi sudah lewat: ditolak 409 UNGGAH_DITUTUP', async () => {
    // Selesai 3 menit lalu, jendela unggah hanya 1 menit. Batas kumpul masih jauh, jadi penjadwal tidak menutup sesi ini.
    const sesi = await data.buatSesi(kelasId, {
      paketId: paketHitungan,
      mulai: menitDariSekarang(-60),
      selesai: menitDariSekarang(-3),
      toleransiKumpulMenit: toleransiEdit + 30,
      durasiUnggahMenit: 1,
    });
    const { hp } = await peserta(sesi.id, menitDariSekarang(-4));
    const d = await daftar(hp, sesi.id);
    expect(d.isi).toMatchObject({ perlu: true, status: 'DITUTUP', bolehUnggah: false, menit: 1 });
    const r = await unggah(hp, sesi.id);
    expect(r.status).toBe(409);
    expect(r.isi.kode).toBe('UNGGAH_DITUTUP');
    expect(isiFolder(sesi.id)).toEqual([]);
  });

  it('sesi yang selesai jauh di masa lalu (durasi bawaan Pengaturan): ditolak 409 UNGGAH_DITUTUP', async () => {
    const { durasiUnggahFotoMenit } = await getPengaturan();
    const sesi = await data.buatSesi(kelasId, {
      paketId: paketHitungan,
      mulai: menitDariSekarang(-durasiUnggahFotoMenit - 180),
      selesai: menitDariSekarang(-durasiUnggahFotoMenit - 120),
      ditutupAt: menitDariSekarang(-durasiUnggahFotoMenit - 100),
    });
    const { hp } = await peserta(sesi.id, menitDariSekarang(-durasiUnggahFotoMenit - 125));
    const r = await unggah(hp, sesi.id);
    expect(r.status).toBe(409);
    expect(r.isi.kode).toBe('UNGGAH_DITUTUP');
  });

  it('paket tanpa soal hitungan: perlu false dan unggahan ditolak 409', async () => {
    const sesi = await data.buatSesi(kelasId, { paketId: paketTanpaHitungan, mulai: menitDariSekarang(-30), selesai: menitDariSekarang(60) });
    const { hp } = await peserta(sesi.id, new Date());
    expect((await daftar(hp, sesi.id)).isi.perlu).toBe(false);
    expect((await unggah(hp, sesi.id)).status).toBe(409);
    expect(isiFolder(sesi.id)).toEqual([]);
  });
});

describe('sesi yang rinciannya sudah dipurge', () => {
  it('unggahan ditolak walau jendelanya masih terbuka, juga bila purge selesai selagi unggahan berjalan', async () => {
    const sesiId = (await data.buatSesi(kelasId, { paketId: paketHitungan, mulai: menitDariSekarang(-30), selesai: menitDariSekarang(60) })).id;
    const { hp, peserta: ps } = await peserta(sesiId, menitDariSekarang(-1));
    expect((await daftar(hp, sesiId)).isi.status).toBe('TERBUKA');
    let lepas = () => {};
    const tahan = new Promise<void>((r) => (lepas = r));
    const purge = prisma.$transaction(
      async (tx) => {
        await tx.sesiUjian.update({ where: { id: sesiId }, data: { rincianDihapusAt: new Date() } });
        await tahan;
      },
      { timeout: 15_000 },
    );
    await new Promise((r) => setTimeout(r, 100));
    const unggahan = unggah(hp, sesiId);
    await new Promise((r) => setTimeout(r, 400));
    lepas();
    await purge;
    expect(await unggahan).toMatchObject({ status: 409, isi: { kode: 'UNGGAH_DITUTUP' } });
    expect((await daftar(hp, sesiId)).isi).toMatchObject({ status: 'DITUTUP', bolehUnggah: false });
    expect((await unggah(hp, sesiId)).status).toBe(409);
    expect(await prisma.lampiranHitungan.count({ where: { pesertaId: ps.id } })).toBe(0);
    expect(isiFolder(sesiId)).toEqual([]);
  });
});
