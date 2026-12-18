import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Raka #10, #11, #12: ubah jam, edit, dan hapus sesi oleh admin, beserta balapannya dengan penjadwal dan siswa.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
// Penghapusan file ditiru: test tidak menyentuh folder unggahan.
// Toleransi edit dibuat tetap 5 menit, supaya test tidak bergantung pada isi Pengaturan bersama.
const TOLERANSI_EDIT = 5;
vi.mock('@/lib/settings', async (asli) => {
  const m = await asli<typeof import('@/lib/settings')>();
  return { ...m, getPengaturan: async () => ({ ...(await m.getPengaturan()), toleransiEditMenit: TOLERANSI_EDIT }) };
});
vi.mock('@/lib/penyimpanan', async (asli) => ({ ...(await asli<typeof import('@/lib/penyimpanan')>()), hapusLampiran: vi.fn(async () => undefined) }));
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });
// Jam aplikasi dibekukan di besok siang (12.00 WIB): isian form hanya punya satu tanggal, jadi test tidak boleh bergantung pada tengah malam,
// dan sesi uji selalu berada di masa depan bagi penjadwal sungguhan yang mungkin berjalan di database yang sama.
vi.useFakeTimers({ toFake: ['Date'], now: Math.floor(Date.now() / 86_400_000) * 86_400_000 + 29 * 3_600_000 });

import { DELETE as hapusSesi, PATCH as ubahSesi } from '@/app/api/admin/sesi/[id]/route';
import { POST as aksiAdmin } from '@/app/api/admin/sesi/[id]/aksi/route';
import { POST as buatSesi } from '@/app/api/admin/sesi/route';
import { GET as bacaUjian } from '@/app/api/ujian/[sesiId]/route';
import { GET as baBaca, PUT as baSimpan } from '@/app/api/guru/mengawas/[sesiId]/berita-acara/route';
import { POST as aksiPengawas } from '@/app/api/guru/mengawas/[sesiId]/aksi/route';
import { POST as detak } from '@/app/api/ujian/[sesiId]/detak/route';
import { PUT as simpanJawaban } from '@/app/api/ujian/[sesiId]/jawaban/route';
import { POST as mulaiUjian } from '@/app/api/ujian/[sesiId]/mulai/route';
import { POST as masukkanToken } from '@/app/api/ujian/[sesiId]/token/route';
import { isoTanggalWIB, jam } from '@/lib/format';
import { hapusLampiran } from '@/lib/penyimpanan';
import { tutupSesi } from '@/lib/penutupan';
import { getPengaturan } from '@/lib/settings';
import { DataUji, MENIT, Perangkat, SOAL_CAMPURAN, bacaJson, menitDariSekarang, params, permintaanJson, prisma } from './bantu';

const data = new DataUji('ubahsesi');
let sekolah: Awaited<ReturnType<DataUji['buatSekolah']>>;
let paketId: number;
let paketLain: number;
let soalPg: { id: number; opsi: { id: number }[] };
let admin: { id: number; nama: string };
let adminGrup: Perangkat;
let adminGrupLain: Perangkat;
let toleransiEdit: number;

/** Jam dibulatkan ke menit, karena isian form hanya sampai menit. */
const menitBulat = (menit: number) => new Date(Math.floor(menitDariSekarang(menit).getTime() / MENIT) * MENIT);
const isianJam = (mulai: Date | null, selesai: Date) => ({ tanggal: isoTanggalWIB(mulai ?? selesai), ...(mulai ? { jamMulai: jam(mulai) } : {}), jamSelesai: jam(selesai) });
const ubah = async (hp: Perangkat, id: number, isi: object) => bacaJson(await hp.panggil(() => ubahSesi(permintaanJson(`/api/admin/sesi/${id}`, 'PATCH', isi), params({ id: String(id) }))));
const hapus = async (hp: Perangkat, id: number) => bacaJson(await hp.panggil(() => hapusSesi(permintaanJson(`/api/admin/sesi/${id}`, 'DELETE'), params({ id: String(id) }))));
const aksi = async (hp: Perangkat, id: number, isi: object) => bacaJson(await hp.panggil(() => aksiAdmin(permintaanJson(`/api/admin/sesi/${id}/aksi`, 'POST', isi), params({ id: String(id) }))));
const aksiGuru = async (hp: Perangkat, id: number, isi: object) =>
  bacaJson(await hp.panggil(() => aksiPengawas(permintaanJson(`/api/guru/mengawas/${id}/aksi`, 'POST', isi), params({ sesiId: String(id) }))));
type RuteSiswa = (req: Request, ctx: { params: Promise<{ sesiId: string }> }) => Promise<Response>;
const sebagaiSiswa = async (hp: Perangkat, fn: RuteSiswa, id: number, metode = 'POST', isi?: object) =>
  bacaJson(await hp.panggil(() => fn(permintaanJson(`/api/ujian/${id}`, metode, isi), params({ sesiId: String(id) }))));
const baris = (id: number) => prisma.sesiUjian.findUniqueOrThrow({ where: { id } });
const log = (sesiId: number, kode: string) => prisma.logAktivitas.findMany({ where: { sesiId, kode }, orderBy: { id: 'asc' } });

async function sesi(mulai: Date, selesai: Date, lain: Partial<Parameters<DataUji['buatSesi']>[1]> = {}, kelasId = sekolah.kelas.id) {
  return data.buatSesi(kelasId, { paketId, mulai, selesai, ...lain });
}
async function peserta(sesiId: number, isi: Parameters<DataUji['buatPeserta']>[2] = {}, kelasId = sekolah.kelas.id) {
  const s = await data.buatSiswa(kelasId);
  const sid = await data.buatSesiLogin(s.id);
  return { siswa: s, peserta: await data.buatPeserta(sesiId, s.id, { tokenLoginId: sid, ...isi }), hp: new Perangkat({ sid_siswa: sid }) };
}
const sudahMasuk = () => ({ jamMasuk: menitDariSekarang(-30), kehadiran: 'HADIR' as const });

/** Transaksi yang menahan kunci barisnya sampai `lepas()` dipanggil, untuk meniru permintaan lain yang sedang berjalan. */
async function tahan(isi: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<unknown>) {
  let lepas = () => {};
  let siap = () => {};
  const ditahan = new Promise<void>((r) => (lepas = r));
  const mulai = new Promise<void>((r) => (siap = r));
  const selesai = prisma.$transaction(
    async (tx) => {
      await isi(tx);
      siap();
      await ditahan;
    },
    { timeout: 15_000 },
  );
  await mulai;
  return async () => {
    lepas();
    await selesai;
  };
}
// Jam aktif sesi login diisi database dengan jam sungguhan, jadi disamakan dengan jam yang dibekukan supaya loginnya tidak kedaluwarsa.
const buatSesiLogin = data.buatSesiLogin.bind(data);
data.buatSesiLogin = async (...arg) => {
  const id = await buatSesiLogin(...arg);
  await prisma.sesiLogin.update({ where: { id }, data: { lastSeen: new Date() } });
  return id;
};

const jeda = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  toleransiEdit = (await getPengaturan()).toleransiEditMenit;
  expect(toleransiEdit).toBe(TOLERANSI_EDIT);
  sekolah = await data.buatSekolah();
  const p = await data.buatPaket(sekolah, SOAL_CAMPURAN);
  paketId = p.paket.id;
  soalPg = p.soal[0];
  paketLain = (await data.buatPaket(sekolah, SOAL_CAMPURAN)).paket.id;
  const grupLain = await prisma.grupKelas.create({ data: { nama: `Grup Lain ${data.akhiran}` } });
  data.grupIds.push(grupLain.id);
  admin = await data.buatAdmin({ peran: 'GRUP', grupIds: [sekolah.grup.id] });
  adminGrup = await data.perangkatAdmin(admin.id);
  adminGrupLain = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [grupLain.id] })).id);
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('ubah jam sebelum mulai (Raka #10)', () => {
  it('jam mulai dan selesai bisa dimajukan dan dimundurkan, dan tercatat di log dengan nilai lama dan baru', async () => {
    const s = await sesi(menitBulat(60), menitBulat(120));
    const [mulai, selesai] = [menitBulat(30), menitBulat(150)];
    const r = await ubah(adminGrup, s.id, isianJam(mulai, selesai));
    expect(r.status).toBe(200);
    expect(await baris(s.id)).toMatchObject({ mulai, selesai, token: s.token });
    const [catatan] = await log(s.id, 'JAM_SESI_DIUBAH');
    expect(catatan).toMatchObject({
      aktorTipe: 'ADMIN',
      aktorId: String(admin.id),
      data: { admin: admin.nama, lama: { mulai: s.mulai.toISOString(), selesai: s.selesai.toISOString() }, baru: { mulai: mulai.toISOString(), selesai: selesai.toISOString() } },
    });
  });

  it('jam mulai yang sudah lewat, selesai sebelum mulai, dan tanggal mustahil ditolak 400 tanpa mengubah apa pun', async () => {
    const s = await sesi(menitBulat(60), menitBulat(120));
    expect((await ubah(adminGrup, s.id, isianJam(menitBulat(-5), menitBulat(120)))).status).toBe(400);
    expect((await ubah(adminGrup, s.id, isianJam(menitBulat(90), menitBulat(80)))).status).toBe(400);
    expect((await ubah(adminGrup, s.id, { tanggal: '2026-02-31', jamMulai: '07:00', jamSelesai: '08:00' })).status).toBe(400);
    expect(await baris(s.id)).toMatchObject({ mulai: s.mulai, selesai: s.selesai });
    expect(await log(s.id, 'JAM_SESI_DIUBAH')).toHaveLength(0);
  });

  it('field jam yang tidak dikirim tidak berubah (tinjauan C1 no. 4)', async () => {
    const s = await sesi(menitBulat(60), menitBulat(120));
    const mulai = menitBulat(30);
    expect((await ubah(adminGrup, s.id, { tanggal: isoTanggalWIB(mulai), jamMulai: jam(mulai) })).status).toBe(200);
    expect(await baris(s.id)).toMatchObject({ mulai, selesai: s.selesai });
    expect((await ubah(adminGrup, s.id, { jamSelesai: jam(menitBulat(150)) })).status).toBe(200);
    expect(await baris(s.id)).toMatchObject({ mulai, selesai: menitBulat(150) });
  });

  it('sesi yang rinciannya sudah dihapus tidak bisa diubah jamnya', async () => {
    const s = await sesi(menitBulat(60), menitBulat(120));
    await prisma.sesiUjian.update({ where: { id: s.id }, data: { rincianDihapusAt: new Date() } });
    const r = await ubah(adminGrup, s.id, isianJam(menitBulat(30), menitBulat(120)));
    expect(r.status).toBe(409);
    expect(r.isi.pesan).toMatch(/Rincian sudah dihapus/);
  });

  it('isian yang sama dengan jam tersimpan tidak mengubah dan tidak mencatat apa pun', async () => {
    const s = await sesi(new Date(menitBulat(60).getTime() + 20_000), menitBulat(120));
    expect((await ubah(adminGrup, s.id, isianJam(s.mulai, s.selesai))).status).toBe(200);
    expect((await baris(s.id)).mulai).toEqual(s.mulai);
    expect(await log(s.id, 'JAM_SESI_DIUBAH')).toHaveLength(0);
  });

  it('token yang bentrok di jendela waktu baru diganti, dan admin diberi tahu', async () => {
    const token = '135790';
    await sesi(menitBulat(60 * 24 * 40), menitBulat(60 * 24 * 40 + 60), { token });
    const s = await sesi(menitBulat(60 * 24 * 30), menitBulat(60 * 24 * 30 + 60), { token });
    const r = await ubah(adminGrup, s.id, isianJam(menitBulat(60 * 24 * 40 + 100), menitBulat(60 * 24 * 40 + 160)));
    expect(r.status).toBe(200);
    const baru = (await baris(s.id)).token;
    expect(baru).not.toBe(token);
    expect(r.isi.pesan).toContain(baru);
    expect((await log(s.id, 'TOKEN_DIUBAH'))[0].data).toMatchObject({ lama: token, baru });
  });
});

describe('ruang tunggu saat jam mulai diubah', () => {
  it('siswa di ruang tunggu mengikuti jam mulai yang diundur dan dimajukan; /mulai menjawab kode BELUM_MULAI selama belum tiba', async () => {
    const s = await sesi(menitBulat(3), menitBulat(60), { masukAwalMenit: 10 });
    const { hp } = await peserta(s.id, { masukRuangTungguAt: new Date() });
    expect((await sebagaiSiswa(hp, detak, s.id)).isi.langkah).toBe('MENUNGGU');
    // Diundur sampai ruang tunggu tertutup lagi.
    expect((await ubah(adminGrup, s.id, isianJam(menitBulat(30), menitBulat(90)))).status).toBe(200);
    const d = await sebagaiSiswa(hp, detak, s.id);
    expect(d.isi).toMatchObject({ langkah: 'BELUM_MULAI', waktu: { mulai: menitBulat(30).toISOString() } });
    expect((await sebagaiSiswa(hp, mulaiUjian, s.id)).isi.kode).toBe('BELUM_MULAI');
    // Dimajukan lagi: ruang tunggu terbuka, token tidak perlu dimasukkan ulang.
    expect((await ubah(adminGrup, s.id, isianJam(menitBulat(5), menitBulat(90)))).status).toBe(200);
    expect((await sebagaiSiswa(hp, detak, s.id)).isi.langkah).toBe('MENUNGGU');
    expect((await sebagaiSiswa(hp, mulaiUjian, s.id)).isi.kode).toBe('BELUM_MULAI');
  });
});

describe('kehadiran setelah jam mulai diubah (tinjauan C1 no. 1)', () => {
  it('cap ruang tunggu dari jadwal lama dihapus; siswa yang baru mulai jauh setelah jam mulai baru tercatat TERLAMBAT', async () => {
    const asal = Date.now();
    const s = await sesi(menitBulat(3), menitBulat(60), { masukAwalMenit: 10, batasTerlambatMenit: 10 });
    const { hp, peserta: p } = await peserta(s.id, { masukRuangTungguAt: new Date() });
    const sudah = await peserta(s.id, { ...sudahMasuk(), masukRuangTungguAt: new Date() });
    expect((await ubah(adminGrup, s.id, isianJam(menitBulat(60), menitBulat(120)))).status).toBe(200);
    expect((await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: p.id } })).masukRuangTungguAt).toBeNull();
    // Peserta yang sudah masuk tidak disentuh.
    expect((await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: sudah.peserta.id } })).masukRuangTungguAt).not.toBeNull();
    // Token tetap berlaku: langkah tidak kembali ke TOKEN.
    expect((await sebagaiSiswa(hp, detak, s.id)).isi.langkah).toBe('BELUM_MULAI');
    try {
      vi.setSystemTime(menitBulat(105));
      expect((await sebagaiSiswa(hp, mulaiUjian, s.id)).isi.kehadiran).toBe('TERLAMBAT');
    } finally {
      vi.setSystemTime(asal);
    }
  });

  it('siswa yang masih menunggu di ruang tunggu baru diberi cap ulang begitu ruang tunggu jadwal baru terbuka, tanpa memasukkan token lagi', async () => {
    const asal = Date.now();
    const s = await sesi(menitBulat(3), menitBulat(60), { masukAwalMenit: 10, batasTerlambatMenit: 0 });
    const { hp, peserta: p } = await peserta(s.id, { masukRuangTungguAt: new Date() });
    expect((await ubah(adminGrup, s.id, isianJam(menitBulat(60), menitBulat(120)))).status).toBe(200);
    // Dihitung sebelum jam dibekukan ulang, karena menitBulat() relatif ke jam saat dipanggil.
    const [menunggu, lewatMulai] = [menitBulat(55), new Date(menitBulat(60).getTime() + 30_000)];
    try {
      vi.setSystemTime(menunggu);
      const r = await sebagaiSiswa(hp, bacaUjian, s.id, 'GET');
      expect(r.isi.langkah).toBe('MENUNGGU');
      const cap = (await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: p.id } })).masukRuangTungguAt;
      expect(cap?.getTime()).toBe(menunggu.getTime());
      vi.setSystemTime(lewatMulai);
      expect((await sebagaiSiswa(hp, mulaiUjian, s.id)).isi.kehadiran).toBe('HADIR');
    } finally {
      vi.setSystemTime(asal);
    }
  });
});

describe('ubah jam setelah mulai', () => {
  it('jam mulai terkunci (409), tetapi jam selesai boleh dimajukan dan dimundurkan', async () => {
    const s = await sesi(menitBulat(-30), menitBulat(60));
    const r = await ubah(adminGrup, s.id, isianJam(menitBulat(10), menitBulat(60)));
    expect(r.status).toBe(409);
    expect(r.isi.pesan).toMatch(/Jam mulai/);
    const { hp } = await peserta(s.id, sudahMasuk());
    for (const menit of [15, 90]) {
      const selesai = menitBulat(menit);
      expect((await ubah(adminGrup, s.id, isianJam(null, selesai))).status).toBe(200);
      const d = await sebagaiSiswa(hp, detak, s.id);
      expect(d.isi).toMatchObject({ fase: 'BERLANGSUNG', langkah: 'KERJAKAN', waktu: { selesai: selesai.toISOString() } });
    }
    expect((await baris(s.id)).mulai).toEqual(s.mulai);
    expect((await ubah(adminGrup, s.id, isianJam(null, menitBulat(-1)))).status).toBe(400);
  });

  it('memperpanjang di masa toleransi kumpul membuka lagi jawaban siswa yang belum kumpul; yang sudah kumpul tetap', async () => {
    const s = await sesi(menitBulat(-90), menitDariSekarang(-(toleransiEdit + 1)), { toleransiKumpulMenit: toleransiEdit + 30 });
    const belum = await peserta(s.id, sudahMasuk());
    const sudah = await peserta(s.id, { ...sudahMasuk(), jamKumpul: menitDariSekarang(-5), caraKumpul: 'MANUAL' });
    const telat = await peserta(s.id);
    const jawaban = { items: [{ soalId: soalPg.id, isi: soalPg.opsi[0].id }] };
    expect((await sebagaiSiswa(belum.hp, simpanJawaban, s.id, 'PUT', jawaban)).isi.kode).toBe('TERKUNCI');
    expect((await sebagaiSiswa(telat.hp, detak, s.id)).isi.langkah).toBe('TERTUTUP');

    expect((await ubah(adminGrup, s.id, isianJam(null, menitBulat(20)))).status).toBe(200);
    expect((await sebagaiSiswa(belum.hp, detak, s.id)).isi).toMatchObject({ fase: 'BERLANGSUNG', langkah: 'KERJAKAN' });
    expect((await sebagaiSiswa(belum.hp, simpanJawaban, s.id, 'PUT', jawaban)).status).toBe(200);
    expect((await sebagaiSiswa(telat.hp, detak, s.id)).isi.langkah).toBe('KONFIRMASI');
    expect((await sebagaiSiswa(sudah.hp, detak, s.id)).isi.langkah).toBe('SELESAI');
    expect((await sebagaiSiswa(sudah.hp, simpanJawaban, s.id, 'PUT', jawaban)).isi.kode).toBe('SUDAH_KUMPUL');
  });

  it('sesi yang sudah ditutup, atau yang berita acaranya sudah final, tidak bisa diubah jamnya (409)', async () => {
    const ditutup = await sesi(menitBulat(-90), menitBulat(-30), { ditutupAt: menitDariSekarang(-25) });
    expect((await ubah(adminGrup, ditutup.id, isianJam(null, menitBulat(30)))).status).toBe(409);
    const final = await sesi(menitBulat(-90), menitBulat(-10), { toleransiKumpulMenit: 3 });
    await prisma.beritaAcara.create({ data: { sesiId: final.id, status: 'FINAL' } });
    // Sesi ini sudah lewat batas kumpul tanpa ditutup; penjadwal yang kebetulan berjalan pun membuat hasilnya sama.
    expect((await ubah(adminGrup, final.id, isianJam(null, menitBulat(30)))).status).toBe(409);
  });
});

describe('balapan tutupSesi dengan perpanjangan', () => {
  it('sesi yang diperpanjang selagi tutupSesi menunggu kunci tidak ikut ditutup, dan tidak ada siswa yang dikumpulkan', async () => {
    // Masih di dalam masa kumpul menurut jam nyata, supaya penjadwal lain yang memakai DB ini tidak menutupnya; `now` tutupSesi dimajukan.
    const s = await sesi(menitBulat(-60), menitBulat(5));
    const { peserta: p } = await peserta(s.id, sudahMasuk());
    const belum = await peserta(s.id);
    const now = menitDariSekarang(10);
    const lepas = await tahan((tx) => tx.sesiUjian.update({ where: { id: s.id }, data: { selesai: menitBulat(45) } }));
    const tutup = tutupSesi(s.id, now);
    await jeda(300);
    await lepas();
    expect(await tutup).toBe(false);
    expect((await baris(s.id)).ditutupAt).toBeNull();
    expect((await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: p.id } })).jamKumpul).toBeNull();
    expect((await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: belum.peserta.id } })).kehadiran).toBe('BELUM');
    expect(await log(s.id, 'SESI_DITUTUP')).toHaveLength(0);
  });

  it('perpanjangan yang menunggu penutupan ditolak 409 dan sesinya tetap tertutup', async () => {
    const s = await sesi(menitBulat(-60), menitBulat(5));
    const lepas = await tahan((tx) => tx.sesiUjian.update({ where: { id: s.id }, data: { ditutupAt: new Date() } }));
    const r = ubah(adminGrup, s.id, isianJam(null, menitBulat(45)));
    await jeda(300);
    await lepas();
    expect((await r).status).toBe(409);
    expect((await baris(s.id)).selesai).toEqual(s.selesai);
  });

  it('sesi yang benar-benar lewat batas kumpul ditutup tepat sekali', async () => {
    const s = await sesi(menitBulat(-60), menitBulat(5));
    await peserta(s.id, sudahMasuk());
    const now = menitDariSekarang(10);
    const hasil = await Promise.all([tutupSesi(s.id, now), tutupSesi(s.id, now), tutupSesi(s.id, now)]);
    expect(hasil.filter(Boolean)).toHaveLength(1);
    expect(await log(s.id, 'SESI_DITUTUP')).toHaveLength(1);
    expect(await log(s.id, 'KUMPUL_OTOMATIS')).toHaveLength(1);
  });
});

describe('edit sesi (Raka #11)', () => {
  it('mengganti kelas menyelaraskan peserta: siswa AKTIF kelas baru masuk, peserta kelas yang dilepas dihapus', async () => {
    const [a, b, c] = [await data.buatKelas(sekolah.grup.id), await data.buatKelas(sekolah.grup.id), await data.buatKelas(sekolah.grup.id)];
    const s = await sesi(menitBulat(120), menitBulat(180), {}, a.id);
    await prisma.sesiKelas.create({ data: { sesiId: s.id, kelasId: b.id } });
    await peserta(s.id, {}, a.id);
    const tetap = await peserta(s.id, {}, b.id);
    const baru = await data.buatSiswa(c.id);
    const keluar = await data.buatSiswa(c.id);
    await prisma.siswa.update({ where: { id: keluar.id }, data: { status: 'KELUAR' } });

    const r = await ubah(adminGrup, s.id, { paketId: paketLain, kelasIds: [b.id, c.id], batasTerlambat: 25, ruang: '  Lab 2 ', pengawasIds: [sekolah.guru.id] });
    expect(r.status).toBe(200);
    const hasil = await prisma.pesertaSesi.findMany({ where: { sesiId: s.id }, orderBy: { id: 'asc' } });
    expect(hasil.map((p) => [p.siswaId, p.kelasId])).toEqual([[tetap.siswa.id, b.id], [baru.id, c.id]]);
    expect(hasil[0]).toMatchObject({ id: tetap.peserta.id, seed: tetap.peserta.seed });
    expect((await prisma.sesiKelas.findMany({ where: { sesiId: s.id } })).map((k) => k.kelasId).sort()).toEqual([b.id, c.id].sort());
    expect(await baris(s.id)).toMatchObject({ paketId: paketLain, batasTerlambatMenit: 25, ruang: 'Lab 2' });
    expect(await prisma.pengawasSesi.count({ where: { sesiId: s.id, guruId: sekolah.guru.id } })).toBe(1);
    expect((await log(s.id, 'SESI_DIUBAH'))[0].data).toMatchObject({ admin: admin.nama, lama: { batasTerlambatMenit: 10, ruang: null }, baru: { batasTerlambatMenit: 25, ruang: 'Lab 2' } });
    expect(await log(s.id, 'PENGAWAS_DIATUR')).toHaveLength(1);
  });

  it('siswa yang sudah pindah dari kelas yang dilepas ke kelas baru tetap satu kali menjadi peserta', async () => {
    const [a, b] = [await data.buatKelas(sekolah.grup.id), await data.buatKelas(sekolah.grup.id)];
    const s = await sesi(menitBulat(120), menitBulat(180), {}, a.id);
    const pindah = await peserta(s.id, {}, a.id);
    await prisma.siswa.update({ where: { id: pindah.siswa.id }, data: { kelasId: b.id } });
    const lain = await data.buatSiswa(b.id);
    // Kelas lama dipertahankan: baris peserta lama tidak boleh digandakan atau ditolak karena unik.
    expect((await ubah(adminGrup, s.id, { kelasIds: [a.id, b.id] })).status).toBe(200);
    expect((await prisma.pesertaSesi.findMany({ where: { sesiId: s.id }, orderBy: { id: 'asc' } })).map((p) => [p.siswaId, p.kelasId])).toEqual([[pindah.siswa.id, a.id], [lain.id, b.id]]);
  });

  it('setelah melepas kelas, siswa AKTIF kelas yang dipertahankan yang belum menjadi peserta ikut ditambahkan (tinjauan C1 no. 3)', async () => {
    const [a, b] = [await data.buatKelas(sekolah.grup.id), await data.buatKelas(sekolah.grup.id)];
    const s = await sesi(menitBulat(120), menitBulat(180), {}, a.id);
    await prisma.sesiKelas.create({ data: { sesiId: s.id, kelasId: b.id } });
    await peserta(s.id, {}, a.id);
    const lama = await peserta(s.id, {}, b.id);
    const baru = await data.buatSiswa(b.id);
    expect((await ubah(adminGrup, s.id, { kelasIds: [b.id] })).status).toBe(200);
    expect((await prisma.pesertaSesi.findMany({ where: { sesiId: s.id }, orderBy: { siswaId: 'asc' } })).map((p) => p.siswaId)).toEqual([lama.siswa.id, baru.id].sort((x, y) => x - y));
  });

  it('paket tidak bisa diubah bila jam mulai baru membuat ruang tunggu sudah terbuka (tinjauan C1 no. 5)', async () => {
    const s = await sesi(menitBulat(120), menitBulat(180), { masukAwalMenit: 10 });
    await peserta(s.id);
    expect((await ubah(adminGrup, s.id, { paketId: paketLain, ...isianJam(menitBulat(5), menitBulat(180)) })).status).toBe(409);
    expect(await baris(s.id)).toMatchObject({ paketId, mulai: s.mulai });
  });

  it('aturan kelas sama dengan pembuatan: grup lain 403, kelas tanpa siswa aktif 400, tingkat berbeda 400', async () => {
    const s = await sesi(menitBulat(120), menitBulat(180));
    await peserta(s.id);
    const kelasGrupLain = await data.buatKelas(data.grupIds[1]);
    const kosong = await data.buatKelas(sekolah.grup.id);
    const tingkatX = await data.buatKelas(sekolah.grup.id, { tingkat: 'X' });
    expect((await ubah(adminGrup, s.id, { kelasIds: [kelasGrupLain.id] })).status).toBe(403);
    expect((await ubah(adminGrup, s.id, { kelasIds: [kosong.id] })).status).toBe(400);
    expect((await ubah(adminGrup, s.id, { kelasIds: [tingkatX.id] })).status).toBe(400);
    expect((await ubah(adminGrup, s.id, { kelasIds: [] })).status).toBe(400);
    expect(await prisma.pesertaSesi.count({ where: { sesiId: s.id } })).toBe(1);
  });

  it('setelah ruang tunggu dibuka atau ada siswa yang masuk, paket, kelas, dan batas terlambat 409; jam, ruang, dan pengawas tetap bisa', async () => {
    const terbuka = await sesi(menitBulat(5), menitBulat(60), { masukAwalMenit: 10 });
    const adaMasuk = await sesi(menitBulat(120), menitBulat(180));
    await peserta(adaMasuk.id, { masukRuangTungguAt: new Date() });
    for (const s of [terbuka, adaMasuk]) {
      expect((await ubah(adminGrup, s.id, { paketId: paketLain })).status).toBe(409);
      expect((await ubah(adminGrup, s.id, { batasTerlambat: 30 })).status).toBe(409);
      expect((await ubah(adminGrup, s.id, { ruang: 'Aula', pengawasIds: [sekolah.guru.id], ...isianJam(s.mulai, menitBulat(200)) })).status).toBe(200);
      expect(await baris(s.id)).toMatchObject({ paketId, batasTerlambatMenit: 10, ruang: 'Aula', selesai: menitBulat(200) });
    }
    // Form mengirim semua isian; yang nilainya tidak berubah tidak boleh menggagalkan perubahan lain.
    expect((await ubah(adminGrup, terbuka.id, { paketId, kelasIds: [sekolah.kelas.id], batasTerlambat: 10, ruang: 'Aula 2' })).status).toBe(200);
  });

  it('SUSULAN: paket dan kelas tidak bisa diubah, tetapi jam, batas terlambat, dan ruang bisa', async () => {
    const induk = await sesi(menitBulat(-300), menitBulat(-200), { ditutupAt: menitDariSekarang(-190) });
    const s = await sesi(menitBulat(120), menitBulat(180), { sesiIndukId: induk.id });
    const kelas = await data.buatKelas(sekolah.grup.id);
    await data.buatSiswa(kelas.id);
    expect((await ubah(adminGrup, s.id, { paketId: paketLain })).status).toBe(409);
    expect((await ubah(adminGrup, s.id, { kelasIds: [kelas.id] })).status).toBe(409);
    expect((await ubah(adminGrup, s.id, { batasTerlambat: 5, ruang: 'R1', ...isianJam(menitBulat(130), menitBulat(190)) })).status).toBe(200);
    expect(await baris(s.id)).toMatchObject({ paketId, batasTerlambatMenit: 5, ruang: 'R1', mulai: menitBulat(130) });
  });

  it('siswa yang masuk ruang tunggu selagi edit menunggu kuncinya membuat edit kelas ditolak', async () => {
    const s = await sesi(menitBulat(120), menitBulat(180));
    const { peserta: p } = await peserta(s.id);
    const lepas = await tahan((tx) => tx.pesertaSesi.update({ where: { id: p.id }, data: { masukRuangTungguAt: new Date() } }));
    const r = ubah(adminGrup, s.id, { paketId: paketLain });
    await jeda(300);
    await lepas();
    expect((await r).status).toBe(409);
    expect((await baris(s.id)).paketId).toBe(paketId);
  });

  it('ruang terlalu panjang dan id tidak sah ditolak', async () => {
    const s = await sesi(menitBulat(120), menitBulat(180));
    expect((await ubah(adminGrup, s.id, { ruang: 'x'.repeat(61) })).status).toBe(400);
    expect((await ubah(adminGrup, s.id, { pengawasIds: [99_999_999] })).status).toBe(400);
    expect((await ubah(adminGrup, s.id, {})).status).toBe(400);
    expect((await ubah(adminGrup, Number.NaN, { ruang: 'x' })).status).toBe(404);
  });
});

describe('hapus sesi (Raka #11)', () => {
  it('sesi yang belum dimasuki siswa terhapus beserta pesertanya, dan tercatat di log', async () => {
    const s = await sesi(menitBulat(120), menitBulat(180));
    const { peserta: p } = await peserta(s.id);
    const namaFile = `${'a1'.repeat(16)}.png`.replace(/^a1a1/, data.akhiran.slice(-4));
    await prisma.lampiranHitungan.create({ data: { pesertaId: p.id, namaFile, namaAsli: 'x.png', mime: 'image/png', ukuran: 1 } });
    expect((await hapus(adminGrup, s.id)).status).toBe(200);
    expect(await prisma.sesiUjian.findUnique({ where: { id: s.id } })).toBeNull();
    expect(await prisma.pesertaSesi.count({ where: { sesiId: s.id } })).toBe(0);
    expect(vi.mocked(hapusLampiran)).toHaveBeenCalledWith(s.id, namaFile);
    expect((await log(s.id, 'SESI_DIHAPUS'))[0]).toMatchObject({ aktorTipe: 'ADMIN', data: { admin: admin.nama, peserta: 1, kelas: [sekolah.kelas.nama] } });
    expect((await hapus(adminGrup, s.id)).status).toBe(404);
  });

  it('ditolak 409 bila ada siswa di ruang tunggu, sudah masuk ujian, ada susulan, atau berita acara final', async () => {
    const tunggu = await sesi(menitBulat(2), menitBulat(60));
    await peserta(tunggu.id, { masukRuangTungguAt: new Date() });
    const masuk = await sesi(menitBulat(-10), menitBulat(60));
    await peserta(masuk.id);
    await peserta(masuk.id, sudahMasuk());
    const induk = await sesi(menitBulat(-300), menitBulat(-200), { ditutupAt: menitDariSekarang(-190) });
    await sesi(menitBulat(120), menitBulat(180), { sesiIndukId: induk.id });
    const final = await sesi(menitBulat(-300), menitBulat(-200), { ditutupAt: menitDariSekarang(-190) });
    await prisma.beritaAcara.create({ data: { sesiId: final.id, status: 'FINAL' } });
    for (const s of [tunggu, masuk, induk, final]) {
      expect((await hapus(adminGrup, s.id)).status).toBe(409);
      await baris(s.id);
      expect(await log(s.id, 'SESI_DIHAPUS')).toHaveLength(0);
    }
  });

  it('siswa yang masuk selagi penghapusan menunggu kuncinya membatalkan penghapusan', async () => {
    const s = await sesi(menitBulat(-5), menitBulat(60));
    const { peserta: p } = await peserta(s.id);
    const lepas = await tahan((tx) => tx.pesertaSesi.update({ where: { id: p.id }, data: { jamMasuk: new Date() } }));
    const r = hapus(adminGrup, s.id);
    await jeda(300);
    await lepas();
    expect((await r).status).toBe(409);
    await baris(s.id);
  });

  it('siswa yang masuk tepat saat sesinya dihapus mendapat 404 yang jelas, bukan galat 500', async () => {
    for (const fn of ['token', 'mulai'] as const) {
      const s = fn === 'mulai' ? await sesi(menitBulat(-5), menitBulat(60)) : await sesi(menitBulat(5), menitBulat(60), { masukAwalMenit: 30 });
      const { hp, peserta: p } = await peserta(s.id, fn === 'token' ? { tokenLoginId: null } : {});
      const lepas = await tahan((tx) => tx.sesiUjian.delete({ where: { id: s.id } }));
      const r = fn === 'mulai' ? sebagaiSiswa(hp, mulaiUjian, s.id) : sebagaiSiswa(hp, masukkanToken, s.id, 'POST', { token: s.token });
      await jeda(300);
      await lepas();
      expect((await r).status).toBe(404);
      expect(await prisma.logAktivitas.count({ where: { pesertaId: p.id, kode: 'MASUK_UJIAN' } })).toBe(0);
    }
  });
});

describe('hak akses', () => {
  it('Admin Grup lain 403, guru pengawas 403 lewat aksi pengawas dan 401 di route admin', async () => {
    const s = await sesi(menitBulat(120), menitBulat(180));
    await prisma.pengawasSesi.create({ data: { sesiId: s.id, guruId: sekolah.guru.id } });
    const guru = await data.perangkatGuru(sekolah.guru.id);
    expect((await ubah(adminGrupLain, s.id, { ruang: 'x' })).status).toBe(403);
    expect((await hapus(adminGrupLain, s.id)).status).toBe(403);
    expect((await ubah(guru, s.id, { ruang: 'x' })).status).toBe(401);
    expect((await hapus(guru, s.id)).status).toBe(401);
    for (const nama of ['UBAH_JAM', 'ATUR_WAKTU', 'TOKEN_BUAT_ULANG', 'ATUR_PENGAWAS']) expect((await aksiGuru(guru, s.id, { aksi: nama, ...isianJam(menitBulat(130), menitBulat(190)) })).status).toBe(403);
    expect(await baris(s.id)).toMatchObject({ mulai: s.mulai, ruang: null });
  });
});

describe('aksi bersama admin dan pengawas (P3-36)', () => {
  it('RESET_LOGIN dan ATUR_DURASI_UNGGAH berperilaku sama; log menyebut nama pelaku', async () => {
    const s = await sesi(menitBulat(-10), menitBulat(60));
    await prisma.pengawasSesi.create({ data: { sesiId: s.id, guruId: sekolah.guru.id } });
    const guru = await data.perangkatGuru(sekolah.guru.id);
    const { siswa, peserta: p } = await peserta(s.id);
    const sesiLain = await sesi(menitBulat(-10), menitBulat(60));
    for (const [kirim, hp, pelaku] of [[aksi, adminGrup, { admin: admin.nama }], [aksiGuru, guru, { pengawas: sekolah.guru.nama }]] as const) {
      await data.buatSesiLogin(siswa.id);
      expect((await kirim(hp, s.id, { aksi: 'RESET_LOGIN', pesertaId: p.id })).status).toBe(200);
      expect(await prisma.sesiLogin.count({ where: { akunTipe: 'SISWA', akunId: siswa.id, aktif: true } })).toBe(0);
      expect((await log(s.id, 'RESET_LOGIN')).at(-1)!.data).toMatchObject({ ...pelaku, siswa: siswa.nama });
      expect((await kirim(hp, s.id, { aksi: 'RESET_LOGIN', pesertaId: 'abc' })).status).toBe(404);
      expect((await kirim(hp, s.id, { aksi: 'ATUR_DURASI_UNGGAH', menit: 45 })).status).toBe(200);
      expect((await baris(s.id)).durasiUnggahMenit).toBe(45);
      expect((await log(s.id, 'ATUR_DURASI_UNGGAH')).at(-1)!.data).toMatchObject({ ...pelaku, baru: 45 });
      expect((await kirim(hp, s.id, { aksi: 'ATUR_DURASI_UNGGAH', menit: 0 })).status).toBe(400);
    }
    expect((await aksi(adminGrup, sesiLain.id, { aksi: 'RESET_LOGIN', pesertaId: p.id })).status).toBe(404);
    expect((await aksiGuru(guru, sesiLain.id, { aksi: 'RESET_LOGIN', pesertaId: p.id })).status).toBe(403);
  });
});

describe('toleransi kumpul harus lebih panjang dari toleransi edit (WAKTU-05)', () => {
  it('ATUR_WAKTU menolak toleransi kumpul yang tidak melebihi toleransi edit, dan sesi yang ditutup', async () => {
    const s = await sesi(menitBulat(60), menitBulat(120));
    expect((await aksi(adminGrup, s.id, { aksi: 'ATUR_WAKTU', masukAwalMenit: 5, toleransiKumpulMenit: toleransiEdit })).status).toBe(400);
    expect((await aksi(adminGrup, s.id, { aksi: 'ATUR_WAKTU', masukAwalMenit: 5, toleransiKumpulMenit: toleransiEdit + 1 })).status).toBe(200);
    expect(await baris(s.id)).toMatchObject({ masukAwalMenit: 5, toleransiKumpulMenit: toleransiEdit + 1 });
    expect((await log(s.id, 'WAKTU_SESI_DIUBAH'))[0].data).toMatchObject({ admin: admin.nama });
    await prisma.sesiUjian.update({ where: { id: s.id }, data: { ditutupAt: new Date() } });
    expect((await aksi(adminGrup, s.id, { aksi: 'ATUR_WAKTU', masukAwalMenit: 5, toleransiKumpulMenit: 20 })).status).toBe(409);
  });
});

describe('token (tinjauan C1 no. 6)', () => {
  it('TOKEN_EDIT menolak token yang dipakai sesi lain pada jam yang sama, dan TOKEN_BUAT_ULANG mencatat token baru', async () => {
    const lain = await sesi(menitBulat(60 * 24 * 50), menitBulat(60 * 24 * 50 + 60), { token: '246802' });
    const s = await sesi(menitBulat(60 * 24 * 50 + 30), menitBulat(60 * 24 * 50 + 90));
    expect((await aksi(adminGrup, s.id, { aksi: 'TOKEN_EDIT', token: lain.token })).status).toBe(409);
    expect((await aksi(adminGrup, s.id, { aksi: 'TOKEN_EDIT', token: '12345' })).status).toBe(400);
    const r = await aksi(adminGrup, s.id, { aksi: 'TOKEN_BUAT_ULANG' });
    expect(r.status).toBe(200);
    expect((await baris(s.id)).token).toBe(r.isi.token);
    expect((await log(s.id, 'TOKEN_DIUBAH')).at(-1)!.data).toMatchObject({ admin: admin.nama, cara: 'buat ulang', lama: s.token, baru: r.isi.token });
  });
});

describe('ruang (Raka #12)', () => {
  it('diisi saat membuat sesi, menjadi isian awal berita acara, dan tidak menimpa isian pengawas', async () => {
    await data.buatSiswa(sekolah.kelas.id);
    const besok = menitDariSekarang(24 * 60);
    const isi = { tipe: 'REGULER', paketId, tanggal: isoTanggalWIB(besok), jamMulai: '07:00', jamSelesai: '08:00', kelasIds: [sekolah.kelas.id], pengawasIds: [sekolah.guru.id], ruang: ' Ruang 07 ' };
    const r = await bacaJson(await adminGrup.panggil(() => buatSesi(permintaanJson('/api/admin/sesi', 'POST', isi))));
    expect(r.status).toBe(200);
    const id = r.isi.id as number;
    data.sesiIds.push(id);
    expect((await baris(id)).ruang).toBe('Ruang 07');

    const guru = await data.perangkatGuru(sekolah.guru.id);
    const baca = async () => (await bacaJson(await guru.panggil(() => baBaca(permintaanJson('/ba', 'GET'), params({ sesiId: String(id) }))))).isi;
    expect(await baca()).toMatchObject({ status: 'BELUM', ruang: 'Ruang 07' });
    await ubah(adminGrup, id, { ruang: 'Ruang 08' });
    expect((await baca()).ruang).toBe('Ruang 08');
    for (const ruang of ['Aula', '']) {
      expect((await guru.panggil(() => baSimpan(permintaanJson('/ba', 'PUT', { ruang, catatan: '' }), params({ sesiId: String(id) })))).status).toBe(200);
      expect((await baca()).ruang).toBe(ruang);
    }
    expect((await ubah(adminGrup, id, { ruang: '' })).status).toBe(200);
    expect((await baris(id)).ruang).toBeNull();
  });
});
