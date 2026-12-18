import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Raka #17 (P3-44): ringkasan Pantau di PesertaSesi (jumlahDijawab, aktivitasKode/Waktu) dan P3-50 (kumpulkanPeserta satu pernyataan).
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

import { Prisma } from '@prisma/client';
import { GET as stateUjian } from '@/app/api/ujian/[sesiId]/route';
import { POST as aksiSesi } from '@/app/api/admin/sesi/[id]/aksi/route';
import { PUT as simpanJawaban } from '@/app/api/ujian/[sesiId]/jawaban/route';
import { POST as kumpul } from '@/app/api/ujian/[sesiId]/kumpul/route';
import { POST as mulai } from '@/app/api/ujian/[sesiId]/mulai/route';
import { POST as kirimToken } from '@/app/api/ujian/[sesiId]/token/route';
import { catatLog, tulisLog } from '@/lib/log';
import { dataPantau } from '@/lib/pantau';
import { sudahDijawab } from '@/lib/penilaian';
import { kumpulkanPeserta } from '@/lib/penutupan';
import { perbaruiSetelahJawab } from '@/lib/ringkasanPantau';
import { DataUji, Perangkat, type SoalUji, bacaJson, menitDariSekarang, params, permintaanJson, prisma } from './bantu';

const data = new DataUji('ringkas');
let sekolah: Awaited<ReturnType<DataUji['buatSekolah']>>;
let kelasId: number;

const PG_DELAPAN: SoalUji[] = Array.from({ length: 8 }, () => ({ tipe: 'PG' as const, opsi: [{ teks: 'A', benar: true }, { teks: 'B' }] }));

beforeAll(async () => {
  sekolah = await data.buatSekolah();
  kelasId = sekolah.kelas.id;
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

const ringkasan = (id: number) =>
  prisma.pesertaSesi.findUniqueOrThrow({ where: { id }, select: { jumlahDijawab: true, aktivitasKode: true, aktivitasWaktu: true, lastSeen: true } });

/** Sesi yang sedang berlangsung untuk paket ini, dengan satu peserta baru yang belum masuk. */
async function sesiBerjalan(soal: SoalUji[]) {
  const paket = await data.buatPaket(sekolah, soal, { acakOpsi: false });
  const sesi = await data.buatSesi(kelasId, { paketId: paket.paket.id, mulai: menitDariSekarang(-5), selesai: menitDariSekarang(60) });
  return { sesi, soal: paket.soal };
}

/** Siswa yang sudah memasukkan token dan menekan mulai, siap menjawab lewat route. */
async function pesertaMengerjakan(sesi: { id: number; token: string }) {
  const s = await data.buatSiswa(kelasId);
  const peserta = await data.buatPeserta(sesi.id, s.id);
  const hp = await data.perangkatSiswa(s.id);
  const p = () => params({ sesiId: String(sesi.id) });
  expect((await hp.panggil(() => kirimToken(permintaanJson(`/api/ujian/${sesi.id}/token`, 'POST', { token: sesi.token }), p()))).status).toBe(200);
  expect((await hp.panggil(() => mulai(permintaanJson(`/api/ujian/${sesi.id}/mulai`, 'POST'), p()))).status).toBe(200);
  return { peserta, hp, siswa: s };
}

const jawab = (hp: Perangkat, sesiId: number, body: unknown) =>
  hp.panggil(() => simpanJawaban(permintaanJson(`/api/ujian/${sesiId}/jawaban`, 'PUT', body), params({ sesiId: String(sesiId) }))).then(bacaJson);

describe('jumlahDijawab (P3-44)', () => {
  it('aturan SQL sama dengan sudahDijawab() untuk setiap tipe soal dan bentuk isi', async () => {
    const { sesi, soal } = await sesiBerjalan([
      { tipe: 'PG', opsi: [{ teks: 'A', benar: true }, { teks: 'B' }] },
      { tipe: 'PGK', opsi: [{ teks: 'A', benar: true }, { teks: 'B' }] },
      { tipe: 'BS', opsi: [{ teks: 'Benar', benar: true }, { teks: 'Salah' }] },
      { tipe: 'ESAI' },
    ]);
    const s = await data.buatSiswa(kelasId);
    const peserta = await data.buatPeserta(sesi.id, s.id);
    const perTipe = Object.fromEntries(soal.map((x) => [x.tipe, x]));
    const opsi = perTipe.PG.opsi[0].id;
    const kasus: [string, unknown][] = [
      ['PG', opsi], ['PG', 0], ['PG', 1.5], ['PG', null], ['PG', String(opsi)], ['PG', [opsi]], ['PG', true], ['PG', {}],
      ['BS', perTipe.BS.opsi[1].id], ['BS', false], ['BS', null],
      ['PGK', []], ['PGK', [opsi]], ['PGK', [1, 2]], ['PGK', 3], ['PGK', 'x'], ['PGK', null], ['PGK', {}], ['PGK', [null]],
      ['ESAI', ''], ['ESAI', '   '], ['ESAI', '\n\t\r\v\f '], ['ESAI', ' 　 ﻿ '], ['ESAI', ' a '], ['ESAI', 'jawaban'],
      ['ESAI', '​'], ['ESAI', 5], ['ESAI', null], ['ESAI', ['a']], ['ESAI', true],
    ];
    for (const [tipe, isi] of kasus) {
      await prisma.jawaban.deleteMany({ where: { pesertaId: peserta.id } });
      await prisma.jawaban.create({
        data: { pesertaId: peserta.id, soalId: perTipe[tipe].id, isi: isi === null ? Prisma.JsonNull : (isi as Prisma.InputJsonValue) },
      });
      await perbaruiSetelahJawab(prisma, peserta.id, new Date());
      const harap = sudahDijawab(tipe, isi) ? 1 : 0;
      expect({ tipe, isi, jumlah: (await ringkasan(peserta.id)).jumlahDijawab }).toEqual({ tipe, isi, jumlah: harap });
    }
  });

  it('route jawaban memperbarui jumlahDijawab, termasuk saat jawaban dikosongkan, dan dataPantau memakainya', async () => {
    const { sesi, soal } = await sesiBerjalan(PG_DELAPAN);
    const { peserta, hp } = await pesertaMengerjakan(sesi);
    expect((await jawab(hp, sesi.id, { items: soal.slice(0, 3).map((x) => ({ soalId: x.id, isi: x.opsi[0].id })) })).status).toBe(200);
    expect((await ringkasan(peserta.id)).jumlahDijawab).toBe(3);
    expect((await jawab(hp, sesi.id, { soalId: soal[1].id, isi: null })).status).toBe(200);
    expect((await ringkasan(peserta.id)).jumlahDijawab).toBe(2);
    const baris = (await dataPantau(sesi.id)).baris.find((b) => b.id === peserta.id);
    expect(baris).toMatchObject({ dijawab: 2, totalSoal: 8 });
  });

  it('permintaan bersamaan dari satu siswa tidak menghasilkan hitungan basi', async () => {
    const { sesi, soal } = await sesiBerjalan(PG_DELAPAN);
    for (let putaran = 0; putaran < 3; putaran++) {
      const { peserta, hp } = await pesertaMengerjakan(sesi);
      const hasil = await Promise.all(soal.map((x) => jawab(hp, sesi.id, { soalId: x.id, isi: x.opsi[0].id })));
      expect(hasil.map((h) => h.status)).toEqual(soal.map(() => 200));
      expect(await prisma.jawaban.count({ where: { pesertaId: peserta.id } })).toBe(soal.length);
      expect((await ringkasan(peserta.id)).jumlahDijawab).toBe(soal.length);
    }
  });
});

describe('aktivitas terakhir', () => {
  it('catatLog dengan pesertaId mengisi aktivitasKode dan aktivitasWaktu sesuai baris log', async () => {
    const { sesi } = await sesiBerjalan(PG_DELAPAN);
    const { peserta } = await pesertaMengerjakan(sesi);
    const awal = await ringkasan(peserta.id);
    const log = await prisma.logAktivitas.findFirstOrThrow({ where: { pesertaId: peserta.id }, orderBy: { id: 'desc' } });
    expect(log.kode).toBe('MASUK_UJIAN');
    expect(awal).toMatchObject({ aktivitasKode: 'MASUK_UJIAN', aktivitasWaktu: log.waktu });

    await catatLog({ kode: 'RESET_LOGIN', aktorTipe: 'ADMIN', aktorId: 1, sesiId: sesi.id, pesertaId: peserta.id });
    const log2 = await prisma.logAktivitas.findFirstOrThrow({ where: { pesertaId: peserta.id }, orderBy: { id: 'desc' } });
    expect(await ringkasan(peserta.id)).toMatchObject({ aktivitasKode: 'RESET_LOGIN', aktivitasWaktu: log2.waktu });
    const baris = (await dataPantau(sesi.id)).baris.find((b) => b.id === peserta.id);
    expect(baris?.aktivitas).toEqual({ kode: 'RESET_LOGIN', waktu: log2.waktu.toISOString() });
  });

  it('tulisLog ikut transaksi pemanggil: log terakhir per peserta yang dipakai, dan batal bersama transaksi', async () => {
    const { sesi } = await sesiBerjalan(PG_DELAPAN);
    const a = await data.buatPeserta(sesi.id, (await data.buatSiswa(kelasId)).id);
    const b = await data.buatPeserta(sesi.id, (await data.buatSiswa(kelasId)).id);
    const w = new Date(Date.now() - 60_000);
    await prisma.$transaction((tx) =>
      tulisLog(tx, [
        { kode: 'NILAI_DIUBAH', aktorTipe: 'GURU', sesiId: sesi.id, pesertaId: a.id, waktu: w },
        { kode: 'POIN_ESAI_DIUBAH', aktorTipe: 'GURU', sesiId: sesi.id, pesertaId: a.id, waktu: w },
        { kode: 'NILAI_DIUBAH', aktorTipe: 'GURU', sesiId: sesi.id, pesertaId: b.id, waktu: w },
        { kode: 'SESI_DIUBAH', aktorTipe: 'ADMIN', sesiId: sesi.id },
      ]),
    );
    expect(await ringkasan(a.id)).toMatchObject({ aktivitasKode: 'POIN_ESAI_DIUBAH', aktivitasWaktu: w });
    expect(await ringkasan(b.id)).toMatchObject({ aktivitasKode: 'NILAI_DIUBAH', aktivitasWaktu: w });

    await expect(
      prisma.$transaction(async (tx) => {
        await tulisLog(tx, { kode: 'RESET_LOGIN', aktorTipe: 'ADMIN', sesiId: sesi.id, pesertaId: a.id });
        throw new Error('batal');
      }),
    ).rejects.toThrow('batal');
    expect((await ringkasan(a.id)).aktivitasKode).toBe('POIN_ESAI_DIUBAH');
    expect(await prisma.logAktivitas.count({ where: { pesertaId: a.id, kode: 'RESET_LOGIN' } })).toBe(0);
  });
});

describe('kumpulkanPeserta (P3-50)', () => {
  it('dua penutupan bersamaan: setiap siswa dikumpulkan dan dicatat tepat sekali, aktivitasnya kode kumpul', async () => {
    const { sesi } = await sesiBerjalan(PG_DELAPAN);
    const ids: number[] = [];
    for (let i = 0; i < 6; i++) ids.push((await data.buatPeserta(sesi.id, (await data.buatSiswa(kelasId)).id, { jamMasuk: menitDariSekarang(-3) })).id);
    const belumMasuk = await data.buatPeserta(sesi.id, (await data.buatSiswa(kelasId)).id);
    const sudah = await data.buatPeserta(sesi.id, (await data.buatSiswa(kelasId)).id, { jamMasuk: menitDariSekarang(-3), jamKumpul: menitDariSekarang(-1), caraKumpul: 'MANUAL' });
    const semua = [...ids, belumMasuk.id, sudah.id];
    const now = new Date();
    const aktor = { aktorTipe: 'SISTEM' as const, sesiId: sesi.id, data: {} };
    const hasil = await Promise.all([
      prisma.$transaction((tx) => kumpulkanPeserta(tx, { pesertaIds: semua, cara: 'OTOMATIS', now, aktor })),
      prisma.$transaction((tx) => kumpulkanPeserta(tx, { pesertaIds: semua, cara: 'PAKSA_ADMIN', now, aktor })),
    ]);
    expect([...hasil[0], ...hasil[1]].sort((x, y) => x - y)).toEqual(ids);
    const log = await prisma.logAktivitas.findMany({ where: { sesiId: sesi.id, kode: { in: ['KUMPUL_OTOMATIS', 'KUMPUL_PAKSA_ADMIN'] } } });
    expect(log.map((l) => l.pesertaId).sort((x, y) => x! - y!)).toEqual(ids);
    for (const l of log) {
      const p = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: l.pesertaId! } });
      expect(p).toMatchObject({ jamKumpul: now, caraKumpul: l.kode === 'KUMPUL_OTOMATIS' ? 'OTOMATIS' : 'PAKSA_ADMIN', aktivitasKode: l.kode, aktivitasWaktu: l.waktu });
    }
    expect(await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: belumMasuk.id } })).toMatchObject({ jamKumpul: null, aktivitasKode: null });
    expect(await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: sudah.id } })).toMatchObject({ caraKumpul: 'MANUAL', aktivitasKode: null });
  });
});

describe('kumpul: aktivitas di update yang sama dan urutan kunci', () => {
  it('kumpul manual: aktivitas KUMPUL_MANUAL sama dengan jam lognya, log tepat satu walau dikirim dua kali bersamaan', async () => {
    const { sesi } = await sesiBerjalan(PG_DELAPAN);
    const { peserta, hp } = await pesertaMengerjakan(sesi);
    const kirim = () => hp.panggil(() => kumpul(permintaanJson(`/api/ujian/${sesi.id}/kumpul`, 'POST'), params({ sesiId: String(sesi.id) })));
    const hasil = await Promise.all([kirim(), kirim()]);
    expect(hasil.map((r) => r.status)).toEqual([200, 200]);
    const log = await prisma.logAktivitas.findMany({ where: { pesertaId: peserta.id, kode: 'KUMPUL_MANUAL' } });
    expect(log).toHaveLength(1);
    expect(await ringkasan(peserta.id)).toMatchObject({ aktivitasKode: 'KUMPUL_MANUAL', aktivitasWaktu: log[0].waktu });
  });

  it('paksa kumpul semua menunggu kunci baris sesi (kunci yang sama dengan tutupSesi), lalu mengumpulkan seperti biasa', async () => {
    const { sesi } = await sesiBerjalan(PG_DELAPAN);
    const ids: number[] = [];
    for (let i = 0; i < 3; i++) ids.push((await data.buatPeserta(sesi.id, (await data.buatSiswa(kelasId)).id, { jamMasuk: menitDariSekarang(-3) })).id);
    const admin = await data.buatAdmin({ peran: 'UTAMA' });
    const hp = await data.perangkatAdmin(admin.id);
    let lepas!: () => void;
    let siap!: () => void;
    const terkunci = new Promise<void>((r) => (siap = r));
    const penahan = prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "SesiUjian" WHERE id = ${sesi.id} FOR UPDATE`;
        siap();
        await new Promise<void>((r) => (lepas = r));
      },
      { timeout: 15_000 },
    );
    await terkunci;
    let selesai = false;
    const r = hp
      .panggil(() => aksiSesi(permintaanJson(`/api/admin/sesi/${sesi.id}/aksi`, 'POST', { aksi: 'PAKSA_KUMPUL_SEMUA' }), params({ id: String(sesi.id) })))
      .then(async (x) => ((selesai = true), await bacaJson(x)));
    await new Promise((t) => setTimeout(t, 400));
    expect(selesai).toBe(false);
    expect(await prisma.pesertaSesi.count({ where: { id: { in: ids }, jamKumpul: { not: null } } })).toBe(0);
    lepas();
    await penahan;
    expect(await r).toMatchObject({ status: 200, isi: { ok: true, pesan: '3 siswa dikumpulkan paksa.' } });
    expect(await prisma.logAktivitas.count({ where: { pesertaId: { in: ids }, kode: 'KUMPUL_PAKSA_ADMIN' } })).toBe(3);
  });
});

describe('Pantau: ruang tunggu dan kehadiran online', () => {
  it('membedakan siswa di ruang tunggu dari yang belum datang', async () => {
    const { sesi } = await sesiBerjalan(PG_DELAPAN);
    const tunggu = await data.buatPeserta(sesi.id, (await data.buatSiswa(kelasId)).id, { masukRuangTungguAt: menitDariSekarang(-6) });
    const belum = await data.buatPeserta(sesi.id, (await data.buatSiswa(kelasId)).id);
    const masuk = await data.buatPeserta(sesi.id, (await data.buatSiswa(kelasId)).id, { masukRuangTungguAt: menitDariSekarang(-6), jamMasuk: menitDariSekarang(-4) });
    const baris = new Map((await dataPantau(sesi.id)).baris.map((b) => [b.id, b]));
    expect(baris.get(tunggu.id)).toMatchObject({ status: 'BELUM_MASUK', diRuangTunggu: true });
    expect(baris.get(belum.id)).toMatchObject({ status: 'BELUM_MASUK', diRuangTunggu: false });
    expect(baris.get(masuk.id)).toMatchObject({ status: 'MENGERJAKAN', diRuangTunggu: false });
  });

  it('GET ujian saat mengerjakan memperbarui lastSeen, sehingga siswa tidak tampil offline setelah reload', async () => {
    const { sesi } = await sesiBerjalan(PG_DELAPAN);
    const { peserta, hp } = await pesertaMengerjakan(sesi);
    await prisma.pesertaSesi.update({ where: { id: peserta.id }, data: { lastSeen: menitDariSekarang(-5) } });
    expect((await dataPantau(sesi.id)).baris.find((b) => b.id === peserta.id)?.online).toBe(false);
    const r = await hp.panggil(() => stateUjian(permintaanJson(`/api/ujian/${sesi.id}`, 'GET'), params({ sesiId: String(sesi.id) })));
    expect(r.status).toBe(200);
    expect(Date.now() - (await ringkasan(peserta.id)).lastSeen!.getTime()).toBeLessThan(10_000);
    expect((await dataPantau(sesi.id)).baris.find((b) => b.id === peserta.id)?.online).toBe(true);
  });
});
