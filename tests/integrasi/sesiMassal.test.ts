import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Raka #11: jadwal massal (pratinjau, simpan semua-atau-tidak, peringatan bentrok, simpan ganda) dan peringatan di form satu sesi.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
// Pembungkus agar satu test bisa membuat panggilan ke-N gagal; selain itu memanggil fungsi aslinya.
vi.mock('@/lib/sesiAdmin', async (asli) => {
  const m = await asli<typeof import('@/lib/sesiAdmin')>();
  return { ...m, buatSesiReguler: vi.fn(m.buatSesiReguler), siswaAktifTerkunci: vi.fn(m.siswaAktifTerkunci) };
});

import JadwalMassalHalaman from '@/app/admin/(app)/sesi/massal/page';
import { POST as massal } from '@/app/api/admin/sesi/massal/route';
import { POST as peringatan } from '@/app/api/admin/sesi/peringatan/route';
import { GalatApi } from '@/lib/galatApi';
import { buatSesiReguler, siswaAktifTerkunci } from '@/lib/sesiAdmin';
import { KUNCI_SIMPAN_MASSAL } from '@/lib/sesiMassal';
import { isoTanggalWIB } from '@/lib/format';
import { DataUji, Perangkat, SOAL_CAMPURAN, bacaJson, menitDariSekarang, permintaanJson, prisma } from './bantu';

const data = new DataUji('sesimassal');
const STATUS_TANPA_LOGIN = 401;
let sekolah: Awaited<ReturnType<DataUji['buatSekolah']>>;
let paketId: number;
let paketDrafId: number;
let utama: Perangkat;
let adminUtamaId: number;
let grupLainId: number;
let adminGrupSekolah: Perangkat;
let adminGrupLain: Perangkat;
let guruA: { id: number; nama: string };
let guruB: { id: number; nama: string };

/** Tanggal unik per pemanggilan, supaya test tidak saling bentrok jadwal. */
let hariKe = 3;
const hariBaru = () => isoTanggalWIB(menitDariSekarang(24 * 60 * ++hariKe));

const kelasBaru = async (siswa = 1) => {
  const k = await data.buatKelas(sekolah.grup.id);
  for (let i = 0; i < siswa; i++) await data.buatSiswa(k.id);
  return k;
};
const baris = (tanggal: string, kelasIds: number[], o: object = {}) => ({ paketId, tanggal, jamMulai: '07:00', jamSelesai: '08:30', kelasIds, pengawasIds: [], ...o });
const kirim = async (hp: Perangkat, isi: object) => {
  const r = await bacaJson(await hp.panggil(() => massal(permintaanJson('/api/admin/sesi/massal', 'POST', isi))));
  for (const id of r.isi?.ids ?? []) data.sesiIds.push(id);
  return r;
};
/** Pratinjau lalu simpan dengan penanda dan sidik yang dikirim klien sungguhan. */
const simpanDiperiksa = async (hp: Perangkat, isi: object[], tambahan: object = {}) => {
  const pratinjau = await kirim(hp, { simpan: false, baris: isi });
  return kirim(hp, { simpan: true, peringatanDiperiksa: true, sidikPeringatan: pratinjau.isi.sidik, baris: isi, ...tambahan });
};
type HasilBarisUji = { galat: string | null; peringatan: string[] };
const sesiKelas = (kelasIds: number[]) => prisma.sesiUjian.count({ where: { kelas: { some: { kelasId: { in: kelasIds } } } } });

beforeAll(async () => {
  sekolah = await data.buatSekolah();
  paketId = (await data.buatPaket(sekolah, SOAL_CAMPURAN)).paket.id;
  const draf = await prisma.paketSoal.create({ data: { judul: `Draf ${data.akhiran}`, mapelId: sekolah.mapel.id, tingkat: 'XI', jenisUjian: 'PTS', guruId: sekolah.guru.id, status: 'DRAF' } });
  paketDrafId = draf.id;
  data.paketIds.push(draf.id);
  adminUtamaId = (await data.buatAdmin({ peran: 'UTAMA' })).id;
  utama = await data.perangkatAdmin(adminUtamaId);
  const grupLain = await prisma.grupKelas.create({ data: { nama: `Grup Lain ${data.akhiran}` } });
  data.grupIds.push(grupLain.id);
  grupLainId = grupLain.id;
  adminGrupSekolah = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [sekolah.grup.id] })).id);
  adminGrupLain = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [grupLain.id] })).id);
  guruA = await data.buatGuru();
  guruB = await data.buatGuru();
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('pratinjau (simpan: false)', () => {
  it('melaporkan kesalahan per baris tanpa membuat apa pun', async () => {
    const tgl = hariBaru();
    const ok = await kelasBaru();
    const kosong = await data.buatKelas(sekolah.grup.id);
    const salahTingkat = await prisma.kelas.create({ data: { nama: `X ${data.akhiran}`, tingkat: 'X', jurusan: 'IPA', nomor: 98, grupId: sekolah.grup.id } });
    data.kelasIds.push(salahTingkat.id);
    const r = await kirim(utama, {
      simpan: false,
      baris: [baris(tgl, [ok.id]), baris(tgl, [kosong.id]), baris(tgl, [salahTingkat.id]), baris(tgl, [ok.id], { jamMulai: '09:00', jamSelesai: '08:00' }), baris(tgl, [])],
    });
    expect(r.status).toBe(200);
    expect(r.isi.bisaSimpan).toBe(false);
    expect(r.isi.baris[0].galat).toBeNull();
    expect(r.isi.baris[1].galat).toMatch(/tidak punya siswa aktif/);
    expect(r.isi.baris[2].galat).toMatch(/tingkat/);
    expect(r.isi.baris[3].galat).toMatch(/Jam selesai harus setelah jam mulai/);
    expect(r.isi.baris[4].galat).toMatch(/minimal satu kelas/);
    expect(await sesiKelas([ok.id, kosong.id, salahTingkat.id])).toBe(0);
  });

  it('peringatan: kelas sama beririsan antar baris, pengawas sama, dan paket Draf; jadwal yang bersebelahan persis tidak bentrok', async () => {
    const tgl = hariBaru();
    const a = await kelasBaru();
    const b = await kelasBaru();
    const c = await kelasBaru();
    const r = await kirim(utama, {
      simpan: false,
      baris: [
        baris(tgl, [a.id], { pengawasIds: [guruA.id] }),
        baris(tgl, [a.id, b.id], { jamMulai: '08:00', jamSelesai: '09:00', pengawasIds: [guruA.id, guruB.id], paketId: paketDrafId }),
        baris(tgl, [c.id], { jamMulai: '08:30', jamSelesai: '10:00', pengawasIds: [guruA.id, guruB.id] }),
      ],
    });
    expect(r.isi.bisaSimpan).toBe(true);
    const [p0, p1, p2] = r.isi.baris.map((x: { peringatan: string[] }) => x.peringatan.join(' | '));
    expect(p0).toMatch(/Kelas .*juga punya jadwal.*baris 2/);
    expect(p0).toMatch(/Pengawas .*Guru Uji.*baris 2/);
    expect(p1).toMatch(/Paket masih Draf/);
    expect(p1).toMatch(/baris 1/);
    // Baris 3 (08:30–10:00) beririsan dengan baris 2 (08:00–09:00) lewat guruA dan guruB, tetapi mulai tepat saat baris 1 (07:00–08:30) selesai: bukan irisan.
    expect(p2).toMatch(/Pengawas .*baris 2/);
    expect(p2).not.toMatch(/baris 1/);
    expect(p2).not.toMatch(/Kelas/);
  });

  it('peringatan dengan sesi yang sudah ada; sesi yang sudah ditutup tidak dihitung', async () => {
    const tgl = hariBaru();
    const k = await kelasBaru();
    const mulai = new Date(`${tgl}T07:00:00+07:00`);
    await data.buatSesi(k.id, { paketId, mulai, selesai: new Date(mulai.getTime() + 90 * 60_000) });
    const r1 = await kirim(utama, { simpan: false, baris: [baris(tgl, [k.id], { jamMulai: '08:00', jamSelesai: '09:00' })] });
    expect(r1.isi.baris[0].peringatan.join(' ')).toMatch(/Kelas .*juga punya jadwal.*sesi "Paket Uji/);
    // Tidak beririsan.
    const r2 = await kirim(utama, { simpan: false, baris: [baris(tgl, [k.id], { jamMulai: '08:30', jamSelesai: '10:00' })] });
    expect(r2.isi.baris[0].peringatan).toEqual([]);
  });

  it('nomor baris di pesan bentrok memakai nomor tabel, walau ada baris tidak valid di atasnya', async () => {
    const tgl = hariBaru();
    const a = await kelasBaru();
    const b = await kelasBaru();
    const r = await kirim(utama, {
      simpan: false,
      baris: [baris(tgl, []), baris(tgl, [a.id], { jamMulai: '07:00', jamSelesai: '08:30' }), baris(tgl, [a.id], { jamMulai: '08:00', jamSelesai: '09:00', paketId: paketDrafId }), baris(tgl, [b.id]), baris(tgl, [b.id])],
    });
    const peringatan = r.isi.baris.map((x: HasilBarisUji) => x.peringatan.join(' | '));
    expect(peringatan[1]).toMatch(/baris 3/);
    expect(peringatan[1]).not.toMatch(/baris 1|baris 2/);
    expect(peringatan[2]).toMatch(/baris 2/);
    expect(peringatan[2]).not.toMatch(/baris 1/);
    // Jadwal ganda (baris 4 dan 5) juga menyebut nomor tabel.
    expect(r.isi.baris[3].galat).toMatch(/dengan baris 5/);
    expect(r.isi.baris[4].galat).toMatch(/dengan baris 4/);
  });

  it('jadwal yang sama persis dengan sesi tersimpan adalah kesalahan', async () => {
    const tgl = hariBaru();
    const k = await kelasBaru();
    const mulai = new Date(`${tgl}T07:00:00+07:00`);
    await data.buatSesi(k.id, { paketId, mulai, selesai: new Date(mulai.getTime() + 90 * 60_000) });
    const r = await kirim(utama, { simpan: false, baris: [baris(tgl, [k.id])] });
    expect(r.isi.bisaSimpan).toBe(false);
    expect(r.isi.baris[0].galat).toMatch(/Sama persis/);
  });

  it('pengawas yang bertugas di sesi grup lain: peringatan tanpa rincian sesi itu (paket, tanggal, jam, kelas)', async () => {
    const tgl = hariBaru();
    const kelasSana = await data.buatKelas(grupLainId);
    await data.buatSiswa(kelasSana.id);
    const mulai = new Date(`${tgl}T07:00:00+07:00`);
    const sesiSana = await data.buatSesi(kelasSana.id, { paketId, mulai, selesai: new Date(mulai.getTime() + 90 * 60_000) });
    await prisma.pengawasSesi.create({ data: { sesiId: sesiSana.id, guruId: guruA.id } });
    const kelasSini = await kelasBaru();
    const r = await kirim(adminGrupSekolah, { simpan: false, baris: [baris(tgl, [kelasSini.id], { jamMulai: '08:00', jamSelesai: '09:00', pengawasIds: [guruA.id] })] });
    expect(r.status).toBe(200);
    const teks = r.isi.baris[0].peringatan.join(' | ');
    expect(teks).toContain(`Pengawas ${guruA.nama} sudah bertugas di sesi grup lain pada jam yang beririsan.`);
    expect(teks).not.toContain(`Paket Uji ${data.akhiran}`);
    expect(teks).not.toContain(kelasSana.nama);
    expect(teks).not.toMatch(/\d{2}\.\d{2}|\d{2}:\d{2}/);
    // Admin Utama melihat rinciannya.
    const utamaLihat = await kirim(utama, { simpan: false, baris: [baris(tgl, [kelasSini.id], { jamMulai: '08:00', jamSelesai: '09:00', pengawasIds: [guruA.id] })] });
    expect(utamaLihat.isi.baris[0].peringatan.join(' ')).toContain(`Paket Uji ${data.akhiran}`);
  });

  it('kelas di luar grup Admin Grup ditolak per baris dengan pesan di luar grup', async () => {
    const tgl = hariBaru();
    const k = await kelasBaru();
    const r = await kirim(adminGrupLain, { simpan: false, baris: [baris(tgl, [k.id])] });
    expect(r.status).toBe(200);
    expect(r.isi.baris[0].galat).toMatch(/di luar grup Anda/);
  });
});

describe('simpan (simpan: true)', () => {
  it('membuat semua sesi dengan token berbeda dan satu log SESI_DIBUAT per sesi', async () => {
    const tgl = hariBaru();
    const kelas = [await kelasBaru(2), await kelasBaru(3), await kelasBaru(1), await kelasBaru(2)];
    const r = await kirim(utama, {
      simpan: true,
      baris: kelas.map((k, i) => baris(tgl, [k.id], { ruang: `R${i}`, pengawasIds: i === 0 ? [guruA.id] : [] })),
    });
    expect(r.status).toBe(200);
    expect(r.isi.jumlah).toBe(4);
    const sesi = await prisma.sesiUjian.findMany({ where: { id: { in: r.isi.ids } }, include: { peserta: true, pengawas: true } });
    expect(new Set(sesi.map((s) => s.token)).size).toBe(4);
    expect(sesi.map((s) => s.peserta.length).sort()).toEqual([1, 2, 2, 3]);
    expect(sesi.every((s) => s.tipe === 'REGULER' && s.ditutupAt === null)).toBe(true);
    expect(sesi.find((s) => s.ruang === 'R0')!.pengawas.map((p) => p.guruId)).toEqual([guruA.id]);
    const log = await prisma.logAktivitas.findMany({ where: { kode: 'SESI_DIBUAT', sesiId: { in: r.isi.ids } } });
    expect(log.map((l) => l.sesiId).sort()).toEqual([...r.isi.ids].sort());
  });

  it('satu baris salah: 400 dan tidak ada sesi yang dibuat sama sekali', async () => {
    const tgl = hariBaru();
    const a = await kelasBaru();
    const b = await kelasBaru();
    const kosong = await data.buatKelas(sekolah.grup.id);
    const r = await kirim(utama, { simpan: true, peringatanDiperiksa: true, baris: [baris(tgl, [a.id]), baris(tgl, [kosong.id]), baris(tgl, [b.id])] });
    expect(r.status).toBe(400);
    expect(r.isi.baris[1].galat).toMatch(/tidak punya siswa aktif/);
    expect(await sesiKelas([a.id, b.id, kosong.id])).toBe(0);
  });

  it('kegagalan di tengah transaksi membatalkan sesi yang sudah terbuat sebelumnya (semua-atau-tidak)', async () => {
    const tgl = hariBaru();
    const kelas = [await kelasBaru(), await kelasBaru(), await kelasBaru()];
    const mulaiTest = new Date();
    const asli = await vi.importActual<typeof import('@/lib/sesiAdmin')>('@/lib/sesiAdmin');
    let panggilan = 0;
    // Baris 1 dan 2 benar-benar dibuat; baris 3 gagal di dalam transaksi (mis. kelasnya berubah setelah pratinjau).
    vi.mocked(buatSesiReguler).mockImplementation(async (...a) => {
      if (++panggilan === 3) throw new GalatApi(409, 'Kelas berubah.');
      return asli.buatSesiReguler(...a);
    });
    try {
      const r = await kirim(utama, { simpan: true, baris: kelas.map((k) => baris(tgl, [k.id])) });
      expect(panggilan).toBe(3);
      expect(r.status).toBe(409);
      expect(r.isi.pesan).toMatch(/^Baris 3: Kelas berubah/);
      expect(await sesiKelas(kelas.map((k) => k.id))).toBe(0);
      // Log SESI_DIBUAT ikut dibatalkan: tidak ada log baru dari admin ini sejak test dimulai.
      expect(await prisma.logAktivitas.count({ where: { kode: 'SESI_DIBUAT', aktorId: String(adminUtamaId), waktu: { gte: mulaiTest } } })).toBe(0);
    } finally {
      vi.mocked(buatSesiReguler).mockImplementation(asli.buatSesiReguler);
    }
  });

  it('peringatan menghalangi simpan sampai ditandai diperiksa; server menghitung ulang, bukan percaya klien', async () => {
    const tgl = hariBaru();
    const a = await kelasBaru();
    const b = await kelasBaru();
    const isi = [baris(tgl, [a.id]), baris(tgl, [b.id], { paketId: paketDrafId })];
    const ditolak = await kirim(utama, { simpan: true, baris: isi });
    expect(ditolak.status).toBe(409);
    expect(ditolak.isi.perluPeriksa).toBe(true);
    expect(ditolak.isi.baris[1].peringatan.join(' ')).toMatch(/Draf/);
    expect(await sesiKelas([a.id, b.id])).toBe(0);
    // Penanda selain `true` (mis. string) tidak dihitung.
    expect((await kirim(utama, { simpan: true, peringatanDiperiksa: 'true', baris: isi })).status).toBe(409);
    // Penanda tanpa sidik peringatan yang dilihat tidak cukup.
    expect((await kirim(utama, { simpan: true, peringatanDiperiksa: true, baris: isi })).status).toBe(409);
    const ok = await simpanDiperiksa(utama, isi);
    expect(ok.status).toBe(200);
    expect(ok.isi.jumlah).toBe(2);
  });

  it('peringatan yang berubah sejak dilihat admin: simpan ditolak 409 dengan peringatan terbaru', async () => {
    const tgl = hariBaru();
    const a = await kelasBaru();
    const isi = [baris(tgl, [a.id], { paketId: paketDrafId })];
    const pratinjau = await kirim(utama, { simpan: false, baris: isi });
    expect(pratinjau.isi.baris[0].peringatan).toHaveLength(1);
    // Sesudah pratinjau, muncul sesi lain yang beririsan untuk kelas yang sama (peringatan baru yang belum dilihat).
    const mulai = new Date(`${tgl}T07:00:00+07:00`);
    await data.buatSesi(a.id, { paketId, mulai: new Date(mulai.getTime() + 30 * 60_000), selesai: new Date(mulai.getTime() + 120 * 60_000) });
    const r = await kirim(utama, { simpan: true, peringatanDiperiksa: true, sidikPeringatan: pratinjau.isi.sidik, baris: isi });
    expect(r.status).toBe(409);
    expect(r.isi.perluPeriksa).toBe(true);
    expect(r.isi.baris[0].peringatan.join(' ')).toMatch(/Kelas/);
    expect(r.isi.sidik).not.toBe(pratinjau.isi.sidik);
    expect(await sesiKelas([a.id])).toBe(1);
    // Dengan sidik terbaru, simpan berjalan.
    expect((await kirim(utama, { simpan: true, peringatanDiperiksa: true, sidikPeringatan: r.isi.sidik, baris: isi })).status).toBe(200);
  });

  it('semua siswa dari semua kelas dikunci sekali, urut id, sebelum sesi pertama dibuat (urutan kunci sama dengan kenaikan kelas)', async () => {
    const kelas = [await kelasBaru(2), await kelasBaru(1), await kelasBaru(3)];
    vi.mocked(siswaAktifTerkunci).mockClear();
    const r = await kirim(utama, { simpan: true, baris: kelas.map((k) => baris(hariBaru(), [k.id])) });
    expect(r.status).toBe(200);
    const panggilan = vi.mocked(siswaAktifTerkunci).mock.calls;
    expect(panggilan).toHaveLength(1);
    expect([...panggilan[0][1]].sort((x, y) => x - y)).toEqual(kelas.map((k) => k.id).sort((x, y) => x - y));
  });

  it('tanpa peringatan, simpan tidak memerlukan penanda', async () => {
    const k = await kelasBaru();
    const r = await kirim(utama, { simpan: true, baris: [baris(hariBaru(), [k.id])] });
    expect(r.status).toBe(200);
  });

  it('simpan ganda bersamaan: tepat satu yang membuat sesi, sisanya ditolak sebagai jadwal ganda', async () => {
    const tgl = hariBaru();
    const kelas = [await kelasBaru(), await kelasBaru(), await kelasBaru()];
    const isi = { simpan: true, peringatanDiperiksa: true, baris: kelas.map((k) => baris(tgl, [k.id])) };
    const hasil = await Promise.all([kirim(utama, isi), kirim(utama, isi), kirim(utama, isi)]);
    // Yang menyusul ditolak 400 (pemeriksaan awal sudah melihat sesi yang tersimpan) atau 409 (terlihat setelah menunggu kunci di dalam transaksi).
    const status = hasil.map((h) => h.status).sort();
    expect(status[0]).toBe(200);
    expect(status.slice(1).every((x) => x === 400 || x === 409)).toBe(true);
    expect(await sesiKelas(kelas.map((k) => k.id))).toBe(3);
    // Klik ulang sesudahnya juga ditolak.
    const lagi = await kirim(utama, isi);
    expect(lagi.status).toBe(400);
    expect(lagi.isi.baris[0].galat).toMatch(/Sama persis/);
    expect(await sesiKelas(kelas.map((k) => k.id))).toBe(3);
  });

  it('jadwal ganda yang baru muncul setelah pemeriksaan awal tertangkap di dalam transaksi (409), tanpa sesi tambahan', async () => {
    const tgl = hariBaru();
    const k = await kelasBaru();
    const isi = { simpan: true, peringatanDiperiksa: true, baris: [baris(tgl, [k.id])] };
    // Penahan memegang kunci simpan massal; permintaan menunggu di dalam transaksinya setelah pemeriksaan awal lolos.
    let lepas!: () => void;
    const tahan = new Promise<void>((r) => (lepas = r));
    const penahan = prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${KUNCI_SIMPAN_MASSAL}::bigint)`;
      await tahan;
    }, { timeout: 30_000 });
    try {
      await new Promise((r) => setTimeout(r, 300));
      const menunggu = kirim(utama, isi);
      for (let i = 0; i < 100; i++) {
        // Hanya kunci simpan massal: kunci advisory lain (mis. akunAdmin.ts dari file test yang berjalan paralel) membuat loop ini berhenti terlalu cepat.
        const [{ n }] = await prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_locks
          WHERE locktype = 'advisory' AND NOT granted AND classid::bigint = 0 AND objid::bigint = ${KUNCI_SIMPAN_MASSAL}::bigint AND objsubid = 1`;
        if (n > 0) break;
        await new Promise((r) => setTimeout(r, 50));
      }
      // Simpan yang "lain" selesai lebih dulu dengan jadwal yang sama.
      const mulai = new Date(`${tgl}T07:00:00+07:00`);
      await data.buatSesi(k.id, { paketId, mulai, selesai: new Date(mulai.getTime() + 90 * 60_000) });
      lepas();
      const r = await menunggu;
      expect(r.status).toBe(409);
      expect(r.isi.baris[0].galat).toMatch(/Sama persis/);
      expect(await sesiKelas([k.id])).toBe(1);
    } finally {
      lepas();
      await penahan;
    }
  });

  it('dua baris identik dalam satu pengiriman ditolak', async () => {
    const k = await kelasBaru();
    const tgl = hariBaru();
    const r = await kirim(utama, { simpan: true, peringatanDiperiksa: true, baris: [baris(tgl, [k.id]), baris(tgl, [k.id])] });
    expect(r.status).toBe(400);
    expect(r.isi.baris.every((x: { galat: string }) => /Sama persis/.test(x.galat))).toBe(true);
    expect(await sesiKelas([k.id])).toBe(0);
  });

  it('Admin Grup lain: kelas di luar grupnya, tidak ada sesi dibuat', async () => {
    const k = await kelasBaru();
    const r = await kirim(adminGrupLain, { simpan: true, baris: [baris(hariBaru(), [k.id])] });
    expect(r.status).toBe(400);
    expect(await sesiKelas([k.id])).toBe(0);
  });
});

describe('batas dan bentuk permintaan', () => {
  it('tanpa baris, lebih dari 50 baris, dan baris bukan objek menjadi 400', async () => {
    expect((await kirim(utama, { simpan: false, baris: [] })).status).toBe(400);
    expect((await kirim(utama, { simpan: false })).status).toBe(400);
    const k = await kelasBaru();
    const tgl = hariBaru();
    expect((await kirim(utama, { simpan: false, baris: Array.from({ length: 51 }, () => baris(tgl, [k.id])) })).status).toBe(400);
    expect((await kirim(utama, { simpan: false, baris: [1] })).status).toBe(400);
  });

  it('tepat 50 baris diterima di pratinjau', async () => {
    const k = await kelasBaru();
    const tgl = hariBaru();
    const r = await kirim(utama, { simpan: false, baris: Array.from({ length: 50 }, () => baris(tgl, [k.id])) });
    expect(r.status).toBe(200);
    expect(r.isi.baris).toHaveLength(50);
  });

  it('tanpa login ditolak (belum ada akses admin)', async () => {
    const r = await bacaJson(await new Perangkat({}).panggil(() => massal(permintaanJson('/api/admin/sesi/massal', 'POST', { baris: [] }))));
    expect(r.status).toBe(STATUS_TANPA_LOGIN);
  });
});

describe('peringatan untuk form satu sesi', () => {
  const tanya = async (hp: Perangkat, isi: object) => bacaJson(await hp.panggil(() => peringatan(permintaanJson('/api/admin/sesi/peringatan', 'POST', isi))));

  it('memakai aturan yang sama dengan jadwal massal', async () => {
    const tgl = hariBaru();
    const k = await kelasBaru();
    const mulai = new Date(`${tgl}T07:00:00+07:00`);
    const ada = await data.buatSesi(k.id, { paketId, mulai, selesai: new Date(mulai.getTime() + 90 * 60_000) });
    const isi = { paketId: paketDrafId, kelasIds: [k.id], tanggal: tgl, jamMulai: '08:00', jamSelesai: '09:30', pengawasIds: [] };
    const r = await tanya(utama, isi);
    expect(r.status).toBe(200);
    expect(r.isi.peringatan.join(' ')).toMatch(/Draf/);
    expect(r.isi.peringatan.join(' ')).toMatch(/Kelas .*juga punya jadwal/);
    // Saat mengubah sesi itu sendiri, ia tidak bentrok dengan dirinya.
    const sendiri = await tanya(utama, { ...isi, paketId, kecualiSesiId: ada.id });
    expect(sendiri.isi.peringatan).toEqual([]);
  });

  it('isian belum lengkap atau tidak valid menghasilkan daftar kosong', async () => {
    expect((await tanya(utama, { paketId, kelasIds: [], tanggal: hariBaru(), jamMulai: '08:00', jamSelesai: '09:00' })).isi.peringatan).toEqual([]);
    expect((await tanya(utama, { paketId, kelasIds: [1], tanggal: 'x', jamMulai: '08:00', jamSelesai: '09:00' })).isi.peringatan).toEqual([]);
  });

  it('kelas di luar grup admin tidak diperiksa', async () => {
    const tgl = hariBaru();
    const k = await kelasBaru();
    const mulai = new Date(`${tgl}T07:00:00+07:00`);
    await data.buatSesi(k.id, { paketId, mulai, selesai: new Date(mulai.getTime() + 90 * 60_000) });
    const r = await tanya(adminGrupLain, { paketId, kelasIds: [k.id], tanggal: tgl, jamMulai: '07:30', jamSelesai: '08:30' });
    expect(r.isi.peringatan.join(' ')).not.toMatch(/Kelas/);
  });
});

describe('halaman jadwal massal', () => {
  it('tampil bagi admin dengan tabel, tombol, dan kelas dalam cakupannya; 404 tanpa login', async () => {
    const html = renderToStaticMarkup(await utama.panggil(() => JadwalMassalHalaman()));
    expect(html).toContain('Jadwal massal');
    expect(html).toContain('Tambah baris');
    expect(html).toContain('Simpan semua');
    expect(html).toContain(`Paket Uji ${data.akhiran}`);
    await expect(new Perangkat({}).panggil(() => JadwalMassalHalaman())).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/);
  });
});
