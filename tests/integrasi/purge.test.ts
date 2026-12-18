import ExcelJS from 'exceljs';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Raka #9 langkah 4: purge tahun ajaran. Penghapusannya permanen, jadi tahun ajarannya selalu tahun uji jauh di masa depan (pita `purge`),
// `now` disuntikkan, dan file ditulis ke folder sementara: UPLOAD_DIR diisi sebelum modul penyimpanan dimuat.
const folderUji = await vi.hoisted(async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const p = await import('node:path');
  const folder = fs.mkdtempSync(p.join(os.tmpdir(), 'ujian-purge-'));
  process.env.UPLOAD_DIR = folder;
  return folder;
});
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

import { GET as hitungPurge, POST as jalankanPurge } from '@/app/api/admin/purge/route';
import { POST as kunciNilai } from '@/app/api/guru/nilai/kunci/route';
import { PUT as simpanPoinEsai } from '@/app/api/guru/nilai/[pesertaId]/esai/[soalId]/route';
import { PUT as simpanNilai } from '@/app/api/guru/nilai/[pesertaId]/route';
import HalamanKoreksi from '@/app/guru/(app)/koreksi/[sesiId]/[pesertaId]/page';
import HalamanAnalisis from '@/app/guru/(app)/koreksi/[sesiId]/analisis/page';
import HalamanNomor from '@/app/guru/(app)/koreksi/[sesiId]/nomor/[soalId]/page';
import HalamanKelas from '@/app/guru/(app)/koreksi/[sesiId]/page';
import { PESAN_RINCIAN_DIHAPUS } from '@/lib/aturanPurge';
import { buatExcelRekap } from '@/lib/excel';
import { barisNilaiTahun } from '@/lib/eksporNilai';
import { legerKelas } from '@/lib/leger';
import { dataPantau } from '@/lib/pantau';
import { FOLDER_DASAR, simpanLampiran } from '@/lib/penyimpanan';
import { purgeTahunAjaran, ringkasPurge } from '@/lib/purgeTahunAjaran';
import { rekapKelas } from '@/lib/rekap';
import { DataUji, PNG_KECIL, Perangkat, SOAL_CAMPURAN, bacaJson, params, permintaanJson, prisma, tahunDasarUji } from './bantu';

const data = new DataUji('purge');
const T = tahunDasarUji('purge');
const TA = `${T}/${T + 1}`;
const SEBELUM_AKHIR = new Date(`${T + 1}-06-30T10:00:00Z`);
const SESUDAH = new Date(`${T + 1}-08-15T03:00:00Z`);

let sekolah: Awaited<ReturnType<DataUji['buatSekolah']>>;
let paketId: number;
let soal: Awaited<ReturnType<DataUji['buatPaket']>>['soal'];
let utama: Perangkat;
let grup: Perangkat;
let guru: Perangkat;
let adminId: number;

type Isi = { sesiId: number; siswaId: number; pesertaId: number; file: string };
let reguler: Isi;
let susulan: Isi;
let belumDinilai: Isi;
let susulanTerbuka: Isi;
let tahunBerikut: Isi;
let yatim: Isi;

const esai = () => soal.find((s) => s.tipe === 'ESAI')!;
const jalur = (f: Isi) => path.join(folderUji, 'lampiran', String(f.sesiId), f.file);

/** Sesi dengan satu peserta yang punya jawaban, poin esai, catatan, lampiran (file sungguhan), dan log. */
async function sesiLengkap(tanggal: string, o: { sesiIndukId?: number; terbuka?: boolean; nilaiAkhir?: number | null } = {}): Promise<Isi> {
  const jam = (t: string) => new Date(`${tanggal}T${t}:00Z`);
  const sesi = await data.buatSesi(sekolah.kelas.id, { paketId, mulai: jam('01:00'), selesai: jam('02:30'), ditutupAt: o.terbuka ? null : jam('02:35'), sesiIndukId: o.sesiIndukId });
  const siswa = await data.buatSiswa(sekolah.kelas.id);
  // Ringkasan Pantau (#17) diisi seperti yang dilakukan route jawaban dan catatLog, karena jawaban dan log di bawah ditulis langsung.
  const ringkasan = { jumlahDijawab: soal.length, aktivitasKode: 'KUMPUL_MANUAL', aktivitasWaktu: jam('02:00') };
  const peserta = await data.buatPeserta(sesi.id, siswa.id, { kehadiran: 'HADIR', jamMasuk: jam('01:01'), jamKumpul: jam('02:00'), caraKumpul: 'MANUAL', ...ringkasan });
  await prisma.jawaban.createMany({ data: soal.map((s) => ({ pesertaId: peserta.id, soalId: s.id, isi: s.tipe === 'ESAI' ? 'jawaban esai' : s.tipe === 'PGK' ? [s.opsi[0].id] : s.opsi[0].id })) });
  await prisma.nilai.create({ data: { pesertaId: peserta.id, nilaiAkhir: o.nilaiAkhir === undefined ? 88 : o.nilaiAkhir, poinEsai: { [esai().id]: 1 }, catatan: 'catatan koreksi', diisiOleh: 'Guru Uji' } });
  const file = await simpanLampiran(sesi.id, PNG_KECIL, 'png');
  await prisma.lampiranHitungan.create({ data: { pesertaId: peserta.id, namaFile: file, namaAsli: 'a.png', mime: 'image/png', ukuran: PNG_KECIL.length } });
  await prisma.logAktivitas.createMany({
    data: [
      { kode: 'MASUK_UJIAN', aktorTipe: 'SISWA', aktorId: String(siswa.id), pesertaId: peserta.id, sesiId: sesi.id },
      { kode: 'KUMPUL_MANUAL', aktorTipe: 'SISWA', aktorId: String(siswa.id), pesertaId: peserta.id },
      { kode: 'SESI_DITUTUP', aktorTipe: 'SISTEM', sesiId: sesi.id },
    ],
  });
  return { sesiId: sesi.id, siswaId: siswa.id, pesertaId: peserta.id, file };
}

const jumlah = async (f: Isi) => ({
  jawaban: await prisma.jawaban.count({ where: { pesertaId: f.pesertaId } }),
  lampiran: await prisma.lampiranHitungan.count({ where: { pesertaId: f.pesertaId } }),
  log: await prisma.logAktivitas.count({ where: { OR: [{ sesiId: f.sesiId }, { pesertaId: f.pesertaId }] } }),
  file: existsSync(jalur(f)),
});
const UTUH = () => ({ jawaban: soal.length, lampiran: 1, log: 3, file: true });
const KOSONG = { jawaban: 0, lampiran: 0, log: 0, file: false };

/** Semua yang harus tetap sama persis setelah purge, kecuali penanda `rincianDihapusAt`. */
const simpanan = async () => ({
  sesi: (await prisma.sesiUjian.findMany({ where: { id: { in: data.sesiIds } }, include: { kelas: true, beritaAcara: true }, orderBy: { id: 'asc' } })).map((s) => ({ ...s, rincianDihapusAt: null })),
  // Ringkasan Pantau (#17) keluarga yang dipurge (reguler dan susulannya) dihitung dari jawaban dan log yang memang dihapus, jadi hanya di sana
  // dikecualikan dan diperiksa di test rekap di bawah. Keluarga yang dilewati tetap dibandingkan utuh.
  peserta: (await prisma.pesertaSesi.findMany({ where: { sesiId: { in: data.sesiIds } }, orderBy: { id: 'asc' } })).map(
    ({ jumlahDijawab, aktivitasKode, aktivitasWaktu, ...p }) =>
      [reguler.sesiId, susulan.sesiId].includes(p.sesiId) ? p : { ...p, jumlahDijawab, aktivitasKode, aktivitasWaktu },
  ),
  nilai: (await prisma.nilai.findMany({ where: { peserta: { sesiId: { in: data.sesiIds } } }, orderBy: { id: 'asc' } })).map(({ id, pesertaId, nilaiAkhir, diisiOleh, updatedAt }) => ({ id, pesertaId, nilaiAkhir, diisiOleh, updatedAt })),
  siswa: await prisma.siswa.findMany({ where: { id: { in: data.siswaIds } }, orderBy: { id: 'asc' } }),
  paket: await prisma.paketSoal.findMany({ where: { id: paketId }, include: { soal: { include: { opsi: true }, orderBy: { id: 'asc' } } } }),
});

const pelaku = () => ({ adminId, ctx: { ip: null, ua: null } });
const logPurge = () => prisma.logAktivitas.findMany({ where: { kode: 'PURGE_TAHUN_AJARAN', aktorTipe: 'ADMIN', aktorId: String(adminId) }, orderBy: { id: 'asc' } });

const kirimPurge = async (hp: Perangkat, isi: unknown) => bacaJson(await hp.panggil(() => jalankanPurge(permintaanJson('/api/admin/purge', 'POST', isi))));
const semuaUtuh = async () => {
  for (const f of [reguler, susulan, belumDinilai, susulanTerbuka, tahunBerikut, yatim]) expect(await jumlah(f)).toEqual(UTUH());
};

beforeAll(async () => {
  // Jaminan tambahan sebelum menguji penghapusan: folder sementara, dan tahun uji di luar tahun yang mungkin dipakai data asli.
  expect(FOLDER_DASAR).toBe(folderUji);
  expect(T).toBeGreaterThan(2100);
  expect(await prisma.sesiUjian.count({ where: { mulai: { gte: new Date(`${T}-01-01`), lt: new Date(`${T + 3}-01-01`) } } })).toBe(0);
  sekolah = await data.buatSekolah();
  const paket = await data.buatPaket(sekolah, SOAL_CAMPURAN);
  paketId = paket.paket.id;
  soal = paket.soal;
  const admin = await data.buatAdmin({ peran: 'UTAMA' });
  adminId = admin.id;
  utama = await data.perangkatAdmin(admin.id);
  grup = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [sekolah.grup.id] })).id);
  guru = await data.perangkatGuru((await data.buatGuru([{ mapelId: sekolah.mapel.id, kelasId: sekolah.kelas.id }])).id);
  for (const [tahunAjaran, semester, mulai, selesai] of [
    [TA, 'GANJIL', `${T}-07-01`, `${T}-12-31`],
    [TA, 'GENAP', `${T + 1}-01-01`, `${T + 1}-06-30`],
    [`${T + 1}/${T + 2}`, 'GANJIL', `${T + 1}-07-01`, `${T + 1}-12-31`],
  ] as const) {
    data.periodeIds.push((await prisma.periode.create({ data: { tahunAjaran, semester, mulai: new Date(mulai), selesai: new Date(selesai) } })).id);
  }
  reguler = await sesiLengkap(`${T + 1}-06-10`);
  // Susulannya jatuh di tahun ajaran berikutnya, tetapi ikut keluarga induknya.
  susulan = await sesiLengkap(`${T + 1}-07-05`, { sesiIndukId: reguler.sesiId });
  belumDinilai = await sesiLengkap(`${T}-09-01`, { nilaiAkhir: null });
  const indukTerbuka = await sesiLengkap(`${T}-10-01`);
  susulanTerbuka = await sesiLengkap(`${T}-10-05`, { sesiIndukId: indukTerbuka.sesiId, terbuka: true });
  tahunBerikut = await sesiLengkap(`${T + 1}-08-01`);
  yatim = await sesiLengkap(`${T}-11-01`, { sesiIndukId: 2_000_000_000 });
  await prisma.beritaAcara.create({ data: { sesiId: reguler.sesiId, ruang: 'R1', catatan: 'lancar', status: 'FINAL' } });
});

afterAll(async () => {
  await data.bersihkan();
  rmSync(folderUji, { recursive: true, force: true });
  await prisma.$disconnect();
});

describe('sebelum purge', () => {
  it('ringkasan menghitung sasaran dan menyebut sesi yang dilewati beserta alasannya', async () => {
    const r = await ringkasPurge(TA, SESUDAH);
    expect(r).toMatchObject({ alasanTolak: null, sudahDihapus: 0, siap: { sesi: 2, jawaban: soal.length * 2, lampiran: 2, log: 6, koreksi: 2 } });
    expect(r.rentang).toEqual({ dari: `${T + 1}-06-10T01:00:00.000Z`, sampai: `${T + 1}-07-05T01:00:00.000Z` });
    expect(r.dilewati.map((d) => [d.sesiId, d.belumDinilai, d.alasan])).toEqual([
      [belumDinilai.sesiId, 1, '1 peserta belum punya Nilai Akhir'],
      [expect.any(Number), 0, 'ada sesi yang belum ditutup'],
      [yatim.sesiId, 0, 'sesi Reguler induknya tidak ditemukan'],
    ]);
    expect(r.dilewati[0]).toMatchObject({ mapel: sekolah.mapel.nama, kelas: sekolah.kelas.nama, jenis: 'PTS' });
    await semuaUtuh();
  });

  it('ditolak sebelum tahun ajaran berakhir, dan bila periode Genap belum diatur', async () => {
    await expect(purgeTahunAjaran(TA, SEBELUM_AKHIR, pelaku())).rejects.toMatchObject({ status: 409 });
    await expect(purgeTahunAjaran(`${T + 1}/${T + 2}`, new Date(`${T + 3}-01-01T00:00:00Z`), pelaku())).rejects.toMatchObject({ status: 409 });
    await semuaUtuh();
  });

  it('API menolak konfirmasi yang tidak persis, tanpa centang, tahun tidak sah, dan tahun yang belum berakhir', async () => {
    const benar = { tahunAjaran: TA, sudahEkspor: true, konfirmasi: `HAPUS ${TA}` };
    for (const konfirmasi of ['', `hapus ${TA}`, `HAPUS ${TA} `, `HAPUS ${T + 1}/${T + 2}`, TA, undefined, true]) {
      expect((await kirimPurge(utama, { ...benar, konfirmasi })).status).toBe(400);
    }
    for (const sudahEkspor of [false, undefined, 'true', 1]) expect((await kirimPurge(utama, { ...benar, sudahEkspor })).status).toBe(400);
    for (const tahunAjaran of [undefined, '', null, `${T}/${T + 2}`, [TA]]) expect((await kirimPurge(utama, { ...benar, tahunAjaran, konfirmasi: `HAPUS ${tahunAjaran}` })).status).toBe(400);
    // Jam nyata masih jauh sebelum akhir tahun uji.
    expect(await kirimPurge(utama, benar)).toMatchObject({ status: 409, isi: { pesan: expect.stringContaining('belum berakhir') } });
    await semuaUtuh();
  });

  it('Admin Grup 403 dan belum login 401, untuk hitungan maupun penghapusan', async () => {
    for (const [hp, status] of [[grup, 403], [new Perangkat(), 401]] as const) {
      expect((await kirimPurge(hp, { tahunAjaran: TA, sudahEkspor: true, konfirmasi: `HAPUS ${TA}` })).status).toBe(status);
      expect((await hp.panggil(() => hitungPurge(permintaanJson(`/x?tahun=${encodeURIComponent(TA)}`, 'GET')))).status).toBe(status);
    }
    await semuaUtuh();
  });
});

describe('purge lewat API', () => {
  it('menghapus rincian sesi yang siap saja; nilai akhir, peserta, siswa, sesi, berita acara, dan paket tetap sama', async () => {
    // File lain di folder sesi yang sama (bukan milik baris LampiranHitungan) tidak boleh ikut terhapus.
    const asing = path.join(folderUji, 'lampiran', String(reguler.sesiId), 'file-lain.txt');
    writeFileSync(asing, 'x');
    const sebelum = await simpanan();
    const nilaiTahun = await barisNilaiTahun(TA);

    // Jam route diganti ke tahun uji; sesi login admin ikut dimajukan supaya tidak dianggap kedaluwarsa.
    await prisma.sesiLogin.updateMany({ where: { akunTipe: 'ADMIN', akunId: adminId }, data: { lastSeen: SESUDAH } });
    vi.useFakeTimers({ toFake: ['Date'], now: SESUDAH });
    let r;
    try {
      // Dua permintaan beruntun dengan data sama: yang kedua tidak menemukan apa pun untuk dihapus.
      r = await kirimPurge(utama, { tahunAjaran: TA, sudahEkspor: true, konfirmasi: `HAPUS ${TA}` });
      const ulang = await kirimPurge(utama, { tahunAjaran: TA, sudahEkspor: true, konfirmasi: `HAPUS ${TA}` });
      expect(ulang).toMatchObject({ status: 200, isi: { dihapus: { sesi: 0, jawaban: 0, lampiran: 0, log: 0, koreksi: 0 }, sisa: { sudahDihapus: 2 } } });
    } finally {
      vi.useRealTimers();
    }
    expect(r).toMatchObject({ status: 200, isi: { dihapus: { sesi: 2, jawaban: soal.length * 2, lampiran: 2, log: 6, koreksi: 2 }, fileGagal: [], sisa: { siap: { sesi: 0 }, sudahDihapus: 2 } } });
    expect(r.isi.sisa.dilewati).toHaveLength(3);

    for (const f of [reguler, susulan]) {
      expect(await jumlah(f)).toEqual(KOSONG);
      expect(await prisma.nilai.findUnique({ where: { pesertaId: f.pesertaId } })).toMatchObject({ nilaiAkhir: 88, poinEsai: {}, catatan: null });
      expect((await prisma.sesiUjian.findUniqueOrThrow({ where: { id: f.sesiId } })).rincianDihapusAt).toEqual(SESUDAH);
    }
    for (const f of [belumDinilai, susulanTerbuka, tahunBerikut, yatim]) {
      expect(await jumlah(f)).toEqual(UTUH());
      expect(await prisma.nilai.findUnique({ where: { pesertaId: f.pesertaId } })).toMatchObject({ catatan: 'catatan koreksi', poinEsai: { [esai().id]: 1 } });
      expect((await prisma.sesiUjian.findUniqueOrThrow({ where: { id: f.sesiId } })).rincianDihapusAt).toBeNull();
    }
    expect(existsSync(asing)).toBe(true);
    expect(await simpanan()).toEqual(sebelum);
    expect(await barisNilaiTahun(TA)).toEqual(nilaiTahun);

    // Satu catatan per keluarga sesi yang terhapus, ditulis di transaksi yang sama.
    const log = await logPurge();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ sesiId: null, pesertaId: null });
    expect(log[0].data).toEqual({ tahunAjaran: TA, sesi: 2, jawaban: soal.length * 2, lampiran: 2, log: 6, koreksi: 2 });
  });

  it('route nilai, poin esai, dan kunci nilai membalas 409 dengan pesan purge', async () => {
    const id = String(reguler.pesertaId);
    const balasan = [
      await guru.panggil(() => simpanNilai(permintaanJson('/x', 'PUT', { nilaiAkhir: 10, poinEsai: {} }), params({ pesertaId: id }))),
      await guru.panggil(() => simpanPoinEsai(permintaanJson('/x', 'PUT', { poin: 1 }), params({ pesertaId: id, soalId: String(esai().id) }))),
      await guru.panggil(() => kunciNilai(permintaanJson('/x', 'POST', { sesiId: reguler.sesiId, kelasId: sekolah.kelas.id, aksi: 'KUNCI' }))),
    ];
    for (const b of balasan) expect(await bacaJson(b)).toMatchObject({ status: 409, isi: { pesan: PESAN_RINCIAN_DIHAPUS } });
    expect(await prisma.nilai.findUnique({ where: { pesertaId: reguler.pesertaId } })).toMatchObject({ nilaiAkhir: 88, poinEsai: {} });
  });

  it('halaman koreksi, per nomor, dan analisis menampilkan pesan; daftar kelas tetap menampilkan nilai akhir tanpa tautan koreksi', async () => {
    const sesiId = String(reguler.sesiId);
    const kelas = Promise.resolve({ kelas: String(sekolah.kelas.id) });
    const render = async (buka: () => Promise<React.ReactElement>) => renderToStaticMarkup(await guru.panggil(buka));
    for (const html of [
      await render(() => HalamanKoreksi({ params: Promise.resolve({ sesiId, pesertaId: String(reguler.pesertaId) }), searchParams: kelas })),
      await render(() => HalamanNomor({ params: Promise.resolve({ sesiId, soalId: String(esai().id) }), searchParams: kelas })),
      await render(() => HalamanAnalisis({ params: Promise.resolve({ sesiId }), searchParams: kelas })),
    ]) {
      expect(html).toContain(PESAN_RINCIAN_DIHAPUS);
      expect(html).not.toContain(esai().teks);
    }
    const daftar = await render(() => HalamanKelas({ params: Promise.resolve({ sesiId }), searchParams: kelas }));
    expect(daftar).toContain(PESAN_RINCIAN_DIHAPUS);
    expect(daftar).toContain('>88<');
    expect(daftar).not.toContain(`/guru/koreksi/${sesiId}/${reguler.pesertaId}`);
    expect(daftar).not.toContain(`0/${soal.length}`);
  });

  it('rekap, Excel rekap, dan leger: nilai akhir tetap, kolom turunan jawaban "—" dan bukan 0', async () => {
    const r = await rekapKelas(reguler.sesiId, sekolah.kelas.id);
    expect(r.baris).toHaveLength(2);
    for (const b of r.baris) expect(b).toMatchObject({ nilaiAkhir: 88, rincianDihapus: true, dijawab: null, skorObjektif: null, nilaiSaran: null });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await buatExcelRekap(reguler.sesiId, sekolah.kelas.id, 'Uji')).buffer);
    const ws = wb.getWorksheet('Rekap Nilai')!;
    const kepala = Array.from({ length: ws.rowCount }, (_, i) => i + 1).find((n) => ws.getRow(n).getCell(1).value === 'No.')!;
    expect([12, 13, 14, 15].map((k) => ws.getRow(kepala + 1).getCell(k).value)).toEqual(['—', '—', '—', 88]);
    const leger = await legerKelas(sekolah.kelas.id, { tahunAjaran: TA, semester: 'GENAP' }, 'PTS');
    // Leger hanya memuat peserta sesi Reguler.
    expect(leger.baris.map((b) => b.rataRata)).toEqual([88]);
    expect((await dataPantau(reguler.sesiId)).baris.map((b) => b.dijawab)).toEqual([null]);
    expect((await dataPantau(tahunBerikut.sesiId)).baris.map((b) => b.dijawab)).toEqual([soal.length]);
    // #17: log ikut terhapus, jadi ringkasan aktivitas dan jumlah dijawab di PesertaSesi ikut dikosongkan; sesi lain tidak tersentuh.
    expect((await dataPantau(reguler.sesiId)).baris.map((b) => b.aktivitas)).toEqual([null]);
    expect(await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: reguler.pesertaId } })).toMatchObject({ jumlahDijawab: 0, aktivitasKode: null, aktivitasWaktu: null });
    expect((await dataPantau(tahunBerikut.sesiId)).baris.map((b) => b.aktivitas?.kode)).toEqual(['KUMPUL_MANUAL']);
    // Sesi yang belum dipurge tetap dihitung biasa.
    expect((await rekapKelas(tahunBerikut.sesiId, sekolah.kelas.id)).baris[0]).toMatchObject({ rincianDihapus: false, dijawab: soal.length });
  });
});

describe('purge dijalankan lagi setelah sesi yang dilewati dilengkapi', () => {
  it('hanya menghapus sisanya; file yang gagal dihapus dilaporkan tanpa membatalkan', async () => {
    await prisma.nilai.update({ where: { pesertaId: belumDinilai.pesertaId }, data: { nilaiAkhir: 70 } });
    // Folder bernama sama dengan file-nya membuat unlink gagal dengan galat selain ENOENT.
    rmSync(jalur(belumDinilai));
    mkdirSync(jalur(belumDinilai));
    // Dua purge bersamaan: jumlah gabungannya tepat satu kali, tidak ganda.
    const hasil = await Promise.all([purgeTahunAjaran(TA, SESUDAH, pelaku()), purgeTahunAjaran(TA, SESUDAH, pelaku())]);
    const total = (k: 'sesi' | 'jawaban' | 'lampiran' | 'log') => hasil.reduce((n, h) => n + h.dihapus[k], 0);
    expect([total('sesi'), total('jawaban'), total('lampiran'), total('log')]).toEqual([1, soal.length, 1, 3]);
    expect(hasil.flatMap((h) => h.fileGagal)).toEqual([`lampiran/${belumDinilai.sesiId}/${belumDinilai.file}`]);
    expect(await jumlah(belumDinilai)).toMatchObject({ jawaban: 0, lampiran: 0, log: 0 });
    expect(await prisma.nilai.findUnique({ where: { pesertaId: belumDinilai.pesertaId } })).toMatchObject({ nilaiAkhir: 70 });
    for (const f of [susulanTerbuka, tahunBerikut, yatim]) expect(await jumlah(f)).toEqual(UTUH());
  });
});

describe('peserta yang ikut ujian tanpa jamMasuk', () => {
  it('jawaban atau lampiran tanpa Nilai Akhir menahan purge, peserta tanpa keduanya tidak', async () => {
    const f = await sesiLengkap(`${T}-11-10`, { nilaiAkhir: null });
    await prisma.pesertaSesi.update({ where: { id: f.pesertaId }, data: { jamMasuk: null, jamKumpul: null, kehadiran: 'TIDAK_HADIR' } });
    const alasan = async () => (await ringkasPurge(TA, SESUDAH)).dilewati.find((d) => d.sesiId === f.sesiId)?.alasan;
    expect(await alasan()).toBe('1 peserta belum punya Nilai Akhir');
    await prisma.jawaban.deleteMany({ where: { pesertaId: f.pesertaId } });
    expect(await alasan()).toBe('1 peserta belum punya Nilai Akhir');
    await purgeTahunAjaran(TA, SESUDAH, pelaku());
    expect(await jumlah(f)).toEqual({ ...UTUH(), jawaban: 0 });
    await prisma.lampiranHitungan.deleteMany({ where: { pesertaId: f.pesertaId } });
    expect(await alasan()).toBeUndefined();
  });
});

describe('anggaran waktu', () => {
  it('berhenti di antara keluarga sesi bila waktunya habis, dan permintaan berikutnya melanjutkan sisanya', async () => {
    await purgeTahunAjaran(TA, SESUDAH, pelaku());
    const isi = [await sesiLengkap(`${T}-08-01`), await sesiLengkap(`${T}-08-02`), await sesiLengkap(`${T}-08-03`)];
    const logAwal = (await logPurge()).length;
    const langkah = [];
    for (let i = 0; i < 3; i++) langkah.push(await purgeTahunAjaran(TA, SESUDAH, pelaku(), 0));
    expect(langkah.map((h) => [h.dihapus.sesi, h.sisa.siap.sesi])).toEqual([[1, 2], [1, 1], [1, 0]]);
    expect((await logPurge()).length - logAwal).toBe(3);
    for (const f of isi) expect(await jumlah(f)).toEqual(KOSONG);
  });
});

describe('guru menyimpan nilai bersamaan dengan purge', () => {
  it('hasil akhirnya konsisten: nilai akhir sesuai balasan, tanpa poin esai maupun log yang tersisa', async () => {
    const status = new Set<number>();
    for (let i = 0; i < 12; i++) {
      const f = await sesiLengkap(`${T}-12-${String(i + 1).padStart(2, '0')}`);
      const id = String(f.pesertaId);
      const simpan = (): Promise<Response> =>
        i % 2 === 0
          ? simpanNilai(permintaanJson('/x', 'PUT', { nilaiAkhir: 40, poinEsai: { [esai().id]: 0 }, catatan: 'baru' }), params({ pesertaId: id }))
          : simpanPoinEsai(permintaanJson('/x', 'PUT', { poin: 0 }), params({ pesertaId: id, soalId: String(esai().id) }));
      // Purge didahulukan beberapa milidetik secara bergantian supaya kedua urutan kejadian ikut teruji.
      const [balasan] = await Promise.all([guru.panggil(simpan), new Promise((r) => setTimeout(r, (i % 4) * 3)).then(() => purgeTahunAjaran(TA, SESUDAH, pelaku()))]);
      status.add(balasan.status);
      expect([200, 409]).toContain(balasan.status);
      expect(await prisma.nilai.findUnique({ where: { pesertaId: f.pesertaId } })).toMatchObject({ nilaiAkhir: balasan.status === 200 && i % 2 === 0 ? 40 : 88, poinEsai: {}, catatan: null });
      expect(await jumlah(f)).toEqual(KOSONG);
    }
    expect(status.size).toBeGreaterThan(0);
  });
});
