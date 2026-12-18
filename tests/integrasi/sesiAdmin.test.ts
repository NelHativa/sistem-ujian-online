import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// P3-01, P3-02 (SUS-03), larangan lintas grup, dan batas terlambat bawaan (P3-12) pada pembuatan sesi oleh admin.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

import { POST as buatSesi } from '@/app/api/admin/sesi/route';
import FormSusulanHalaman from '@/app/admin/(app)/sesi/[id]/susulan/page';
import { PESAN_RINCIAN_DIHAPUS } from '@/lib/aturanPurge';
import { isoTanggalWIB } from '@/lib/format';
import { getPengaturan } from '@/lib/settings';
import { aksesSesiInduk } from '@/lib/adminApi';
import { calonSusulan } from '@/lib/susulan';
import { DataUji, Perangkat, SOAL_CAMPURAN, bacaJson, menitDariSekarang, permintaanJson, prisma, tahunDasarUji } from './bantu';

const data = new DataUji('sesiadmin');
const T = tahunDasarUji('sesiAdmin');
let sekolah: Awaited<ReturnType<DataUji['buatSekolah']>>;
let paketId: number;
let utama: Perangkat;
let adminGrup: Perangkat;
let adminGrupLain: Perangkat;
let grupLain: { id: number };
let kelasLain: { id: number };

const besok = () => isoTanggalWIB(menitDariSekarang(24 * 60));
const kirim = async (hp: Perangkat, isi: object) => {
  const r = await bacaJson(await hp.panggil(() => buatSesi(permintaanJson('/api/admin/sesi', 'POST', isi))));
  if (r.isi?.id) data.sesiIds.push(r.isi.id);
  return r;
};
const isiSusulan = (sesiIndukId: number, siswaIds: number[], tambahan: object = {}) => ({
  tipe: 'SUSULAN',
  sesiIndukId,
  tanggal: besok(),
  jamMulai: '07:00',
  jamSelesai: '08:30',
  siswaIds,
  pengawasIds: [],
  ...tambahan,
});
const isiReguler = (kelasIds: number[], tambahan: object = {}) => ({ tipe: 'REGULER', paketId, tanggal: besok(), jamMulai: '07:00', jamSelesai: '08:30', kelasIds, pengawasIds: [], ...tambahan });

/** Sesi Reguler yang sudah ditutup di periode Genap uji, dengan peserta yang diberi kehadiran tertentu. */
async function indukDitutup(kelasId: number, siswa: { id: number }[], kehadiran: 'TIDAK_HADIR' | 'HADIR' = 'TIDAK_HADIR', mulai = new Date(`${T + 1}-02-10T01:00:00Z`)) {
  const sesi = await data.buatSesi(kelasId, { paketId, mulai, selesai: new Date(mulai.getTime() + 90 * 60_000), ditutupAt: new Date(mulai.getTime() + 95 * 60_000) });
  for (const s of siswa) await data.buatPeserta(sesi.id, s.id, { kehadiran });
  return sesi;
}

beforeAll(async () => {
  sekolah = await data.buatSekolah();
  paketId = (await data.buatPaket(sekolah, SOAL_CAMPURAN)).paket.id;
  grupLain = await prisma.grupKelas.create({ data: { nama: `Grup Lain ${data.akhiran}` } });
  data.grupIds.push(grupLain.id);
  kelasLain = await data.buatKelas(grupLain.id);
  utama = await data.perangkatAdmin((await data.buatAdmin({ peran: 'UTAMA' })).id);
  adminGrup = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [sekolah.grup.id] })).id);
  adminGrupLain = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [grupLain.id] })).id);
  for (const p of [
    { tahunAjaran: `${T}/${T + 1}`, semester: 'GANJIL' as const, mulai: `${T}-07-10`, selesai: `${T}-12-20` },
    { tahunAjaran: `${T}/${T + 1}`, semester: 'GENAP' as const, mulai: `${T}-12-21`, selesai: `${T + 1}-06-20` },
  ]) {
    data.periodeIds.push((await prisma.periode.create({ data: { ...p, mulai: new Date(p.mulai), selesai: new Date(p.selesai) } })).id);
  }
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('sesi Reguler hanya memasukkan siswa AKTIF (P3-01)', () => {
  it('siswa nonaktif tidak menjadi peserta', async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const a = await data.buatSiswa(kelas.id);
    const b = await data.buatSiswa(kelas.id);
    const keluar = await data.buatSiswa(kelas.id);
    await prisma.siswa.update({ where: { id: keluar.id }, data: { status: 'KELUAR' } });
    const r = await kirim(adminGrup, isiReguler([kelas.id]));
    expect(r.status).toBe(200);
    const peserta = await prisma.pesertaSesi.findMany({ where: { sesiId: r.isi.id } });
    expect(peserta.map((p) => p.siswaId).sort()).toEqual([a.id, b.id].sort());
    expect(peserta.every((p) => p.kelasId === kelas.id)).toBe(true);
  });

  it('tanpa siswa aktif satu pun menjawab 400 dan tidak membuat sesi', async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const s = await data.buatSiswa(kelas.id);
    await prisma.siswa.update({ where: { id: s.id }, data: { status: 'PINDAH' } });
    const sebelum = await prisma.sesiUjian.count({ where: { kelas: { some: { kelasId: kelas.id } } } });
    const r = await kirim(adminGrup, isiReguler([kelas.id]));
    expect(r.status).toBe(400);
    expect(await prisma.sesiUjian.count({ where: { kelas: { some: { kelasId: kelas.id } } } })).toBe(sebelum);
  });
});

describe('id di luar int4 menjadi 400, bukan 500', () => {
  it('kelasIds dan siswaIds raksasa', async () => {
    expect((await kirim(adminGrup, isiReguler([99_999_999_999]))).status).toBe(400);
    const induk = await indukDitutup(sekolah.kelas.id, []);
    expect((await kirim(adminGrup, isiSusulan(induk.id, [99_999_999_999]))).status).toBe(400);
  });
});

describe('sesi lintas grup dilarang', () => {
  it('Admin Utama pun ditolak 400 untuk Reguler yang memilih kelas dari dua grup', async () => {
    const r = await kirim(utama, isiReguler([sekolah.kelas.id, kelasLain.id]));
    expect(r.status).toBe(400);
    expect(r.isi.pesan).toMatch(/satu grup/);
  });

  it('Admin Grup yang memilih kelas grup lain tetap 403', async () => {
    expect((await kirim(adminGrup, isiReguler([kelasLain.id]))).status).toBe(403);
  });

  it('susulan dari sesi lama yang lintas grup ditolak 400 bila siswanya berasal dari dua grup', async () => {
    const siswaA = await data.buatSiswa(sekolah.kelas.id);
    const siswaB = await data.buatSiswa(kelasLain.id);
    const sesi = await indukDitutup(sekolah.kelas.id, [siswaA]);
    await prisma.sesiKelas.create({ data: { sesiId: sesi.id, kelasId: kelasLain.id } });
    await data.buatPeserta(sesi.id, siswaB.id, { kehadiran: 'TIDAK_HADIR' });
    const r = await kirim(utama, isiSusulan(sesi.id, [siswaA.id, siswaB.id]));
    expect(r.status).toBe(400);
    expect(r.isi.pesan).toMatch(/satu grup/);
    // Memilih siswa dari satu grup saja boleh.
    expect((await kirim(utama, isiSusulan(sesi.id, [siswaA.id]))).status).toBe(200);
  });
});

describe('susulan (SUS-03, P3-01, P3-02)', () => {
  it('siswa yang sudah mengumpulkan sesi setara di periode yang sama ditolak 409 dengan namanya', async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const tak = await data.buatSiswa(kelas.id);
    const sudah = await data.buatSiswa(kelas.id);
    const induk = await indukDitutup(kelas.id, [tak, sudah]);
    // Sesi lain mapel/jenis/tingkat sama di periode Genap yang sama, sudah dikumpulkan.
    const lain = await indukDitutup(kelas.id, [], 'HADIR', new Date(`${T + 1}-03-10T01:00:00Z`));
    await data.buatPeserta(lain.id, sudah.id, { kehadiran: 'HADIR', jamKumpul: new Date(`${T + 1}-03-10T02:00:00Z`) });
    const r = await kirim(adminGrup, isiSusulan(induk.id, [tak.id, sudah.id]));
    expect(r.status).toBe(409);
    expect(r.isi.pesan).toContain(sudah.nama);
    expect(r.isi.pesan).not.toContain(tak.nama);
    expect((await kirim(adminGrup, isiSusulan(induk.id, [tak.id]))).status).toBe(200);
  });

  it('mengumpulkan PTS Ganjil tidak menghalangi susulan PTS Genap', async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const s = await data.buatSiswa(kelas.id);
    const induk = await indukDitutup(kelas.id, [s]);
    const ganjil = await indukDitutup(kelas.id, [], 'HADIR', new Date(`${T}-10-10T01:00:00Z`));
    await data.buatPeserta(ganjil.id, s.id, { kehadiran: 'HADIR', jamKumpul: new Date(`${T}-10-10T02:00:00Z`) });
    const r = await kirim(adminGrup, isiSusulan(induk.id, [s.id]));
    expect(r.status).toBe(200);
  });

  it('mapel atau jenis ujian lain di periode yang sama tidak menghalangi', async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const s = await data.buatSiswa(kelas.id);
    const induk = await indukDitutup(kelas.id, [s]);
    const { paket } = await data.buatPaket(sekolah, SOAL_CAMPURAN);
    await prisma.paketSoal.update({ where: { id: paket.id }, data: { jenisUjian: 'PAS' } });
    const lain = await data.buatSesi(kelas.id, { paketId: paket.id, mulai: new Date(`${T + 1}-03-10T01:00:00Z`), selesai: new Date(`${T + 1}-03-10T02:30:00Z`), ditutupAt: new Date(`${T + 1}-03-10T02:35:00Z`) });
    await data.buatPeserta(lain.id, s.id, { kehadiran: 'HADIR', jamKumpul: new Date(`${T + 1}-03-10T02:00:00Z`) });
    expect((await kirim(adminGrup, isiSusulan(induk.id, [s.id]))).status).toBe(200);
  });

  it('siswa yang sudah mengumpulkan di keluarga sesi yang sama (induk + susulan) ditolak', async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const s = await data.buatSiswa(kelas.id);
    const induk = await indukDitutup(kelas.id, [s]);
    const susulan1 = await data.buatSesi(kelas.id, {
      paketId,
      sesiIndukId: induk.id,
      mulai: new Date(`${T + 1}-02-20T01:00:00Z`),
      selesai: new Date(`${T + 1}-02-20T02:30:00Z`),
      ditutupAt: new Date(`${T + 1}-02-20T02:35:00Z`),
    });
    await data.buatPeserta(susulan1.id, s.id, { kehadiran: 'HADIR', jamKumpul: new Date(`${T + 1}-02-20T02:00:00Z`) });
    const r = await kirim(adminGrup, isiSusulan(induk.id, [s.id]));
    expect(r.status).toBe(409);
    expect(r.isi.pesan).toContain(s.nama);
  });

  it('siswa nonaktif ditolak dengan namanya, dan halaman susulan tidak menawarkannya', async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const aktif = await data.buatSiswa(kelas.id);
    const pindah = await data.buatSiswa(kelas.id);
    const induk = await indukDitutup(kelas.id, [aktif, pindah]);
    await prisma.siswa.update({ where: { id: pindah.id }, data: { status: 'PINDAH' } });
    const r = await kirim(adminGrup, isiSusulan(induk.id, [aktif.id, pindah.id]));
    expect(r.status).toBe(400);
    expect(r.isi.pesan).toContain(pindah.nama);
    const calon = await calonSusulan({ id: induk.id, mulai: induk.mulai, paket: { mapelId: sekolah.mapel.id, jenisUjian: 'PTS', tingkat: 'XI' } }, [sekolah.grup.id]);
    expect(calon.map((c) => c.id)).toEqual([aktif.id]);
  });

  it('halaman susulan sesi lama lintas grup hanya menawarkan siswa grup admin', async () => {
    const siswaA = await data.buatSiswa(sekolah.kelas.id);
    const siswaB = await data.buatSiswa(kelasLain.id);
    const sesi = await indukDitutup(sekolah.kelas.id, [siswaA]);
    await prisma.sesiKelas.create({ data: { sesiId: sesi.id, kelasId: kelasLain.id } });
    await data.buatPeserta(sesi.id, siswaB.id, { kehadiran: 'TIDAK_HADIR' });
    const induk = { id: sesi.id, mulai: sesi.mulai, paket: { mapelId: sekolah.mapel.id, jenisUjian: 'PTS', tingkat: 'XI' } };
    expect((await calonSusulan(induk, [sekolah.grup.id])).map((c) => c.id)).toEqual([siswaA.id]);
    expect((await calonSusulan(induk, [grupLain.id])).map((c) => c.id)).toEqual([siswaB.id]);
    expect((await calonSusulan(induk, [sekolah.grup.id, grupLain.id])).map((c) => c.id).sort()).toEqual([siswaA.id, siswaB.id].sort());
  });

  it('siswa yang bukan Tidak hadir, atau sesi induk yang belum ditutup, ditolak', async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const hadir = await data.buatSiswa(kelas.id);
    const indukHadir = await indukDitutup(kelas.id, [hadir], 'HADIR');
    const r = await kirim(adminGrup, isiSusulan(indukHadir.id, [hadir.id]));
    expect(r.status).toBe(409);
    expect(r.isi.pesan).toContain(hadir.nama);

    const s = await data.buatSiswa(kelas.id);
    const terbuka = await data.buatSesi(kelas.id, { paketId, mulai: new Date(`${T + 1}-02-11T01:00:00Z`), selesai: new Date(`${T + 1}-02-11T02:30:00Z`) });
    await data.buatPeserta(terbuka.id, s.id, { kehadiran: 'TIDAK_HADIR' });
    expect((await kirim(adminGrup, isiSusulan(terbuka.id, [s.id]))).status).toBe(409);
  });

  it('siswa luar sesi ditolak, dan siswa yang sudah dijadwalkan susulan lain ditolak (keikutsertaan terakhirnya bukan Tidak hadir)', async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const s = await data.buatSiswa(kelas.id);
    const orangLain = await data.buatSiswa(kelas.id);
    const induk = await indukDitutup(kelas.id, [s]);
    expect((await kirim(adminGrup, isiSusulan(induk.id, [orangLain.id]))).status).toBe(400);
    const pertama = await kirim(adminGrup, isiSusulan(induk.id, [s.id]));
    expect(pertama.status).toBe(200);
    const kedua = await kirim(adminGrup, isiSusulan(induk.id, [s.id]));
    expect(kedua.status).toBe(409);
  });

  it('susulan dari sesi susulan: sesiIndukId selalu menunjuk sesi Reguler', async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const s = await data.buatSiswa(kelas.id);
    const induk = await indukDitutup(kelas.id, [s]);
    const susulan1 = await data.buatSesi(kelas.id, {
      paketId,
      sesiIndukId: induk.id,
      mulai: new Date(`${T + 1}-02-20T01:00:00Z`),
      selesai: new Date(`${T + 1}-02-20T02:30:00Z`),
      ditutupAt: new Date(`${T + 1}-02-20T02:35:00Z`),
    });
    await data.buatPeserta(susulan1.id, s.id, { kehadiran: 'TIDAK_HADIR' });
    const r = await kirim(adminGrup, isiSusulan(susulan1.id, [s.id]));
    expect(r.status).toBe(200);
    expect((await prisma.sesiUjian.findUniqueOrThrow({ where: { id: r.isi.id } })).sesiIndukId).toBe(induk.id);
    const peserta = await prisma.pesertaSesi.findFirstOrThrow({ where: { sesiId: r.isi.id } });
    expect(peserta.kelasId).toBe(kelas.id);
  });

  it('admin grup lain tidak bisa membuat susulan sesi ini (403)', async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const s = await data.buatSiswa(kelas.id);
    const induk = await indukDitutup(kelas.id, [s]);
    expect((await kirim(adminGrupLain, isiSusulan(induk.id, [s.id]))).status).toBe(403);
  });

  it('halaman susulan dari sesi susulan menampilkan kandidat sesi Reguler, dan id tidak sah menjadi 404', async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const s = await data.buatSiswa(kelas.id);
    const induk = await indukDitutup(kelas.id, [s]);
    const susulan1 = await data.buatSesi(kelas.id, { paketId, sesiIndukId: induk.id, mulai: new Date(`${T + 1}-02-20T01:00:00Z`), selesai: new Date(`${T + 1}-02-20T02:30:00Z`), ditutupAt: new Date(`${T + 1}-02-20T02:35:00Z`) });
    await data.buatPeserta(susulan1.id, s.id, { kehadiran: 'TIDAK_HADIR' });
    for (const id of [induk.id, susulan1.id]) {
      const halaman = await adminGrup.panggil(() => FormSusulanHalaman({ params: Promise.resolve({ id: String(id) }) }));
      expect(halaman).toBeTruthy();
    }
    const induknya = { id: induk.id, mulai: induk.mulai, paket: { mapelId: sekolah.mapel.id, jenisUjian: 'PTS', tingkat: 'XI' } };
    expect((await calonSusulan(induknya, [sekolah.grup.id])).map((c) => c.id)).toEqual([s.id]);
    // Id tidak sah, dan admin grup lain, mendapat 404.
    await expect(adminGrup.panggil(() => FormSusulanHalaman({ params: Promise.resolve({ id: 'abc' }) }))).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/);
    await expect(adminGrupLain.panggil(() => FormSusulanHalaman({ params: Promise.resolve({ id: String(induk.id) }) }))).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/);
  });
});

describe('dua admin membuat susulan bersamaan', () => {
  it('siswa yang sama hanya masuk satu susulan, yang lain 409', async () => {
    for (let putaran = 0; putaran < 4; putaran++) {
      const kelas = await data.buatKelas(sekolah.grup.id);
      const s = await data.buatSiswa(kelas.id);
      const induk = await indukDitutup(kelas.id, [s]);
      const hasil = await Promise.all([kirim(adminGrup, isiSusulan(induk.id, [s.id])), kirim(utama, isiSusulan(induk.id, [s.id])), kirim(adminGrup, isiSusulan(induk.id, [s.id]))]);
      expect(hasil.map((h) => h.status).sort()).toEqual([200, 409, 409]);
      expect(await prisma.pesertaSesi.count({ where: { siswaId: s.id, sesi: { sesiIndukId: induk.id } } })).toBe(1);
    }
  });
});

describe('aksesSesiInduk naik sampai sesi Reguler', () => {
  const buatRantai = async () => {
    const kelas = await data.buatKelas(sekolah.grup.id);
    const s = await data.buatSiswa(kelas.id);
    const induk = await indukDitutup(kelas.id, [s]);
    const mulai = new Date(`${T + 1}-02-20T01:00:00Z`);
    const dasar = { paketId, mulai, selesai: new Date(mulai.getTime() + 90 * 60_000), ditutupAt: new Date(mulai.getTime() + 95 * 60_000) };
    const susulan1 = await data.buatSesi(kelas.id, { ...dasar, sesiIndukId: induk.id });
    // Data lama bertingkat: susulan kedua menunjuk susulan pertama, bukan sesi Reguler.
    const susulan2 = await data.buatSesi(kelas.id, { ...dasar, sesiIndukId: susulan1.id });
    return { induk, susulan1, susulan2 };
  };

  it('susulan bertingkat menunjuk sesi Reguler, dan sesi Reguler menunjuk dirinya sendiri', async () => {
    const { induk, susulan1, susulan2 } = await buatRantai();
    for (const id of [induk.id, susulan1.id, susulan2.id]) {
      expect((await adminGrup.panggil(() => aksesSesiInduk(id))).sesi.id).toBe(induk.id);
    }
  });

  it('data melingkar ditolak, bukan perulangan tanpa akhir', async () => {
    const { induk, susulan1 } = await buatRantai();
    await prisma.sesiUjian.update({ where: { id: induk.id }, data: { sesiIndukId: susulan1.id } });
    await expect(adminGrup.panggil(() => aksesSesiInduk(susulan1.id))).rejects.toMatchObject({ status: 409 });
  });
});

describe('batas terlambat bawaan (P3-12)', () => {
  it('susulan tanpa isian batas memakai Pengaturan.batasTerlambatDefault, dan isian eksplisit dihormati', async () => {
    const bawaan = (await getPengaturan()).batasTerlambatDefault;
    const kelas = await data.buatKelas(sekolah.grup.id);
    const a = await data.buatSiswa(kelas.id);
    const b = await data.buatSiswa(kelas.id);
    const induk = await indukDitutup(kelas.id, [a, b]);
    const r1 = await kirim(adminGrup, isiSusulan(induk.id, [a.id]));
    expect((await prisma.sesiUjian.findUniqueOrThrow({ where: { id: r1.isi.id } })).batasTerlambatMenit).toBe(bawaan);
    const r2 = await kirim(adminGrup, isiSusulan(induk.id, [b.id], { batasTerlambat: 27 }));
    expect((await prisma.sesiUjian.findUniqueOrThrow({ where: { id: r2.isi.id } })).batasTerlambatMenit).toBe(27);
  });

  it('Reguler tanpa isian batas juga memakai bawaan', async () => {
    const bawaan = (await getPengaturan()).batasTerlambatDefault;
    const kelas = await data.buatKelas(sekolah.grup.id);
    await data.buatSiswa(kelas.id);
    const r = await kirim(adminGrup, isiReguler([kelas.id]));
    expect((await prisma.sesiUjian.findUniqueOrThrow({ where: { id: r.isi.id } })).batasTerlambatMenit).toBe(bawaan);
  });
});

describe('susulan dari sesi yang rinciannya sudah dipurge', () => {
  it('ditolak 409, juga bila purge selesai selagi pembuatan susulan menunggu kunci; halamannya tanpa form', async () => {
    const s = await data.buatSiswa(sekolah.kelas.id);
    const induk = await indukDitutup(sekolah.kelas.id, [s]);
    let lepas = () => {};
    const tahan = new Promise<void>((r) => (lepas = r));
    const purge = prisma.$transaction(
      async (tx) => {
        await tx.sesiUjian.update({ where: { id: induk.id }, data: { rincianDihapusAt: new Date() } });
        await tahan;
      },
      { timeout: 15_000 },
    );
    await new Promise((r) => setTimeout(r, 100));
    const susulan = kirim(utama, isiSusulan(induk.id, [s.id]));
    await new Promise((r) => setTimeout(r, 400));
    lepas();
    await purge;
    expect(await susulan).toMatchObject({ status: 409, isi: { pesan: expect.stringContaining('Rincian sudah dihapus') } });
    expect((await kirim(utama, isiSusulan(induk.id, [s.id]))).status).toBe(409);
    expect(await prisma.sesiUjian.count({ where: { sesiIndukId: induk.id } })).toBe(0);

    const halaman = renderToStaticMarkup(await utama.panggil(() => FormSusulanHalaman({ params: Promise.resolve({ id: String(induk.id) }) })));
    expect(halaman).toContain(PESAN_RINCIAN_DIHAPUS);
    expect(halaman).not.toContain('<form');
    expect(halaman).not.toContain('<input');
  });
});
