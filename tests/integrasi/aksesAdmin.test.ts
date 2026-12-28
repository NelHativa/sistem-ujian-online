import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Raka #20: hak akses admin. Admin Grup A tidak menyentuh data grup B, route khusus Admin Utama menolak Admin Grup, tanpa login 401,
// dan akun yang wajib ganti password 403. Semua data dibuat sendiri; tidak ada route yang mengubah Pengaturan sampai berhasil.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

// Sakelar ganti password selalu aktif di file ini, tanpa menyentuh baris Pengaturan di DB bersama: tanpa ini 403 dari sakelar bisa dikira 403 dari pemeriksaan grup.
vi.mock('@/lib/settings', async (asli) => {
  const modul = await asli<typeof import('@/lib/settings')>();
  return { ...modul, getPengaturan: async () => ({ ...(await modul.getPengaturan()), gantiPasswordAktif: true }) };
});

import HalamanBeritaAcara from '@/app/admin/(app)/sesi/[id]/berita-acara/page';
import HalamanPantau from '@/app/admin/(app)/sesi/[id]/page';
import HalamanSusulan from '@/app/admin/(app)/sesi/[id]/susulan/page';
import HalamanKartu from '@/app/admin/(app)/data/kartu/page';
import HalamanLog from '@/app/admin/(app)/log/[pesertaId]/page';
import { DELETE as hapusGrup, PATCH as ubahGrup } from '@/app/api/admin/grup/[id]/route';
import { POST as tambahGrup } from '@/app/api/admin/grup/route';
import { DELETE as hapusGuru, PATCH as ubahGuru } from '@/app/api/admin/guru/[id]/route';
import { POST as tambahGuru } from '@/app/api/admin/guru/route';
import { POST as impor } from '@/app/api/admin/impor/route';
import { GET as templat } from '@/app/api/admin/impor/templat/route';
import { DELETE as hapusKelas, PATCH as ubahKelas } from '@/app/api/admin/kelas/[id]/route';
import { POST as tambahKelas } from '@/app/api/admin/kelas/route';
import { GET as leger } from '@/app/api/admin/leger/route';
import { DELETE as hapusMapel, PATCH as ubahMapel } from '@/app/api/admin/mapel/[id]/route';
import { POST as tambahMapel } from '@/app/api/admin/mapel/route';
import { POST as pengaturan } from '@/app/api/admin/pengaturan/route';
import { DELETE as hapusPenugasan } from '@/app/api/admin/penugasan/[id]/route';
import { POST as tambahPenugasan } from '@/app/api/admin/penugasan/route';
import { DELETE as hapusPeriode, PATCH as ubahPeriode } from '@/app/api/admin/periode/[id]/route';
import { POST as tambahPeriode } from '@/app/api/admin/periode/route';
import { POST as resetPassword } from '@/app/api/admin/reset-password/route';
import { POST as aksiSesi } from '@/app/api/admin/sesi/[id]/aksi/route';
import { GET as pantau } from '@/app/api/admin/sesi/[id]/pantau/route';
import { POST as buatSesi } from '@/app/api/admin/sesi/route';
import { DELETE as hapusSiswa, PATCH as ubahSiswa } from '@/app/api/admin/siswa/[id]/route';
import { POST as tambahSiswa } from '@/app/api/admin/siswa/route';
import { GET as rekap } from '@/app/api/rekap/route';
import { nilaiPeriode } from '@/lib/aturanPeriode';
import { daftarPeriode, periodeSesi } from '@/lib/periode';
import { getPengaturan } from '@/lib/settings';
import { isoTanggalWIB } from '@/lib/format';
import { DataUji, Perangkat, SOAL_CAMPURAN, bacaJson, menitDariSekarang, params, permintaanJson, prisma, tahunDasarUji } from './bantu';

const data = new DataUji('aksesadmin');
const T = tahunDasarUji('aksesAdmin');
const ID_TAK_ADA = 2_000_000_000;

let grupA: { id: number };
let grupB: { id: number };
let kelasA: { id: number };
let kelasB: { id: number };
let siswaA: { id: number };
let siswaB: { id: number; passwordHash: string };
let sesiA: { id: number };
let sesiB: { id: number };
let pesertaB: { id: number };
let mapelId: number;
let paketId: number;
let guruId: number;
let penugasanId: number;
let adminA: Perangkat;
let adminB: Perangkat;
let utama: Perangkat;
let wajibGanti: Perangkat;
let anonim: Perangkat;
let periodeId: number;

const j = (metode: string, jalur: string, isi?: unknown) => permintaanJson(jalur, metode, isi);
const p = (id: number | string) => params({ id: String(id) });
const halaman = (id: number) => ({ params: Promise.resolve({ id: String(id) }) });
const jenisBukanDitemukan = /NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/;

/** Semua route admin, dipanggil dengan id yang ada. Dipakai untuk uji tanpa login dan wajib ganti password. */
const SEMUA_ROUTE = (): [string, () => Promise<Response>][] => [
  ['POST grup', () => tambahGrup(j('POST', '/api/admin/grup', { nama: 'X' }))],
  ['PATCH grup', () => ubahGrup(j('PATCH', '/x', { nama: 'X' }), p(grupA.id))],
  ['DELETE grup', () => hapusGrup(j('DELETE', '/x'), p(grupA.id))],
  ['POST guru', () => tambahGuru(j('POST', '/x', {}))],
  ['PATCH guru', () => ubahGuru(j('PATCH', '/x', {}), p(guruId))],
  ['DELETE guru', () => hapusGuru(j('DELETE', '/x'), p(guruId))],
  ['POST impor', () => impor(new Request('http://uji/api/admin/impor', { method: 'POST', body: new FormData() }))],
  ['GET templat impor', () => templat(new Request('http://uji/api/admin/impor/templat?jenis=siswa'))],
  ['POST kelas', () => tambahKelas(j('POST', '/x', {}))],
  ['PATCH kelas', () => ubahKelas(j('PATCH', '/x', {}), p(kelasA.id))],
  ['DELETE kelas', () => hapusKelas(j('DELETE', '/x'), p(kelasA.id))],
  ['GET leger', () => leger(new Request(`http://uji/api/admin/leger?kelas=${kelasA.id}&periode=2026%2F2027%7CGANJIL&jenis=PTS`))],
  ['POST mapel', () => tambahMapel(j('POST', '/x', {}))],
  ['PATCH mapel', () => ubahMapel(j('PATCH', '/x', {}), p(mapelId))],
  ['DELETE mapel', () => hapusMapel(j('DELETE', '/x'), p(mapelId))],
  ['POST pengaturan', () => pengaturan(j('POST', '/x', {}))],
  ['POST penugasan', () => tambahPenugasan(j('POST', '/x', {}))],
  ['DELETE penugasan', () => hapusPenugasan(j('DELETE', '/x'), p(penugasanId))],
  ['POST periode', () => tambahPeriode(j('POST', '/x', {}))],
  ['PATCH periode', () => ubahPeriode(j('PATCH', '/x', {}), p(periodeId))],
  ['DELETE periode', () => hapusPeriode(j('DELETE', '/x'), p(periodeId))],
  ['POST reset password', () => resetPassword(j('POST', '/x', { tipe: 'SISWA', id: siswaA.id }))],
  ['POST aksi sesi', () => aksiSesi(j('POST', '/x', { aksi: 'RESET_LOGIN' }), p(sesiA.id))],
  ['GET pantau', () => pantau(j('GET', '/x'), p(sesiA.id))],
  ['POST sesi', () => buatSesi(j('POST', '/x', {}))],
  ['PATCH siswa', () => ubahSiswa(j('PATCH', '/x', {}), p(siswaA.id))],
  ['DELETE siswa', () => hapusSiswa(j('DELETE', '/x'), p(siswaA.id))],
  ['POST siswa', () => tambahSiswa(j('POST', '/x', {}))],
  ['GET rekap', () => rekap(new Request(`http://uji/api/rekap?sesiId=${sesiA.id}&kelasId=${kelasA.id}`))],
];

const status = async (hp: Perangkat, fn: () => Promise<Response>) => (await hp.panggil(fn)).status;

beforeAll(async () => {
  const sekolah = await data.buatSekolah();
  grupA = sekolah.grup;
  kelasA = sekolah.kelas;
  mapelId = sekolah.mapel.id;
  guruId = sekolah.guru.id;
  grupB = await prisma.grupKelas.create({ data: { nama: `Grup B ${data.akhiran}` } });
  data.grupIds.push(grupB.id);
  kelasB = await data.buatKelas(grupB.id);
  siswaA = await data.buatSiswa(kelasA.id);
  siswaB = await data.buatSiswa(kelasB.id);
  const { paket } = await data.buatPaket(sekolah, SOAL_CAMPURAN);
  paketId = paket.id;
  sesiA = await data.buatSesi(kelasA.id, { paketId: paket.id, mulai: menitDariSekarang(60), selesai: menitDariSekarang(120) });
  sesiB = await data.buatSesi(kelasB.id, { paketId: paket.id, mulai: menitDariSekarang(60), selesai: menitDariSekarang(120) });
  await data.buatPeserta(sesiA.id, siswaA.id);
  pesertaB = await data.buatPeserta(sesiB.id, siswaB.id);
  penugasanId = (await prisma.penugasan.create({ data: { guruId, mapelId, kelasId: kelasA.id } })).id;
  periodeId = (await prisma.periode.create({ data: { tahunAjaran: `${T}/${T + 1}`, semester: 'GANJIL', mulai: new Date(`${T}-07-01`), selesai: new Date(`${T}-12-20`) } })).id;
  data.periodeIds.push(periodeId);
  adminA = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [grupA.id] })).id);
  adminB = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [grupB.id] })).id);
  utama = await data.perangkatAdmin((await data.buatAdmin({ peran: 'UTAMA' })).id);
  wajibGanti = await data.perangkatAdmin((await data.buatAdmin({ peran: 'UTAMA', harusGantiPassword: true })).id);
  anonim = new Perangkat();
});

afterAll(async () => {
  await prisma.periode.deleteMany({ where: { id: { in: data.periodeIds } } });
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('tanpa login dan wajib ganti password', () => {
  it('setiap route admin menjawab 401 tanpa login', async () => {
    for (const [nama, panggil] of SEMUA_ROUTE()) expect(await status(anonim, panggil), nama).toBe(401);
  });

  it('setiap route admin menjawab 403 bagi akun yang wajib ganti password', async () => {
    for (const [nama, panggil] of SEMUA_ROUTE()) {
      const r = await wajibGanti.panggil(panggil);
      expect(r.status, nama).toBe(403);
    }
  });

  it('halaman admin menjawab 404 bagi yang belum login', async () => {
    for (const buka of [() => HalamanPantau(halaman(sesiA.id)), () => HalamanBeritaAcara(halaman(sesiA.id)), () => HalamanSusulan(halaman(sesiA.id))]) {
      await expect(anonim.panggil(buka)).rejects.toThrow(jenisBukanDitemukan);
    }
  });
});

describe('Admin Grup A tidak menyentuh data grup B', () => {
  it('sesi grup B: aksi dan pantau 403, tanpa mengubah apa pun', async () => {
    expect(await status(adminA, () => aksiSesi(j('POST', '/x', { aksi: 'RESET_LOGIN', pesertaId: pesertaB.id }), p(sesiB.id)))).toBe(403);
    expect(await status(adminA, () => aksiSesi(j('POST', '/x', { aksi: 'PAKSA_KUMPUL_SEMUA' }), p(sesiB.id)))).toBe(403);
    expect(await status(adminA, () => pantau(j('GET', '/x'), p(sesiB.id)))).toBe(403);
    expect((await prisma.sesiUjian.findUniqueOrThrow({ where: { id: sesiB.id } })).ditutupAt).toBeNull();
  });

  it('halaman sesi, berita acara, susulan, dan log peserta grup B menjawab 404', async () => {
    for (const buka of [
      () => HalamanPantau(halaman(sesiB.id)),
      () => HalamanBeritaAcara(halaman(sesiB.id)),
      () => HalamanSusulan(halaman(sesiB.id)),
      () => HalamanLog({ params: Promise.resolve({ pesertaId: String(pesertaB.id) }) }),
    ]) {
      await expect(adminA.panggil(buka)).rejects.toThrow(jenisBukanDitemukan);
    }
  });

  it('kartu peserta kelas grup B menjawab 404, kelas sendiri terbuka', async () => {
    await expect(adminA.panggil(() => HalamanKartu({ searchParams: Promise.resolve({ kelas: String(kelasB.id) }) }))).rejects.toThrow(jenisBukanDitemukan);
    await expect(adminA.panggil(() => HalamanKartu({ searchParams: Promise.resolve({ kelas: String(kelasA.id) }) }))).resolves.toBeTruthy();
  });

  it('kelas, siswa, dan penugasan grup B tidak bisa diubah atau dihapus', async () => {
    expect(await status(adminA, () => ubahKelas(j('PATCH', '/x', { nama: 'Peretas', tingkat: 'XI', jurusan: 'IPA', nomor: 1, grupId: grupA.id }), p(kelasB.id)))).toBe(403);
    expect(await status(adminA, () => hapusKelas(j('DELETE', '/x'), p(kelasB.id)))).toBe(403);
    expect(await status(adminA, () => ubahSiswa(j('PATCH', '/x', { nama: 'Peretas' }), p(siswaB.id)))).toBe(403);
    expect(await status(adminA, () => hapusSiswa(j('DELETE', '/x'), p(siswaB.id)))).toBe(403);
    // Memindahkan siswa A ke kelas B juga ditolak.
    const pindah = { nama: 'Siswa Pindahan', nis: '99001', nisn: '', tglLahir: '2009-01-01', jk: 'L', noUrut: 5, status: 'AKTIF', kelasId: kelasB.id };
    expect(await status(adminA, () => ubahSiswa(j('PATCH', '/x', pindah), p(siswaA.id)))).toBe(403);
    expect((await prisma.kelas.findUniqueOrThrow({ where: { id: kelasB.id } })).nama).not.toBe('Peretas');
    expect((await prisma.siswa.findUniqueOrThrow({ where: { id: siswaB.id } })).nama).not.toBe('Peretas');
    expect((await prisma.siswa.findUniqueOrThrow({ where: { id: siswaA.id } })).kelasId).toBe(kelasA.id);
  });

  it('membuat sesi untuk kelas grup B, atau susulan dari sesi grup B, ditolak 403', async () => {
    const dasar = { tanggal: isoTanggalWIB(menitDariSekarang(24 * 60)), jamMulai: '07:00', jamSelesai: '08:30', pengawasIds: [] };
    expect(await status(adminA, () => buatSesi(j('POST', '/x', { ...dasar, tipe: 'REGULER', paketId, kelasIds: [kelasB.id] })))).toBe(403);
    expect(await status(adminA, () => buatSesi(j('POST', '/x', { ...dasar, tipe: 'SUSULAN', sesiIndukId: sesiB.id, siswaIds: [siswaB.id] })))).toBe(403);
  });

  it('leger dan rekap kelas grup B ditolak 403, id tidak sah 404', async () => {
    const q = (kelas: number | string) => new Request(`http://uji/api/admin/leger?kelas=${kelas}&periode=2026%2F2027%7CGANJIL&jenis=PTS`);
    expect(await status(adminA, () => leger(q(kelasB.id)))).toBe(403);
    expect(await status(adminA, () => rekap(new Request(`http://uji/api/rekap?sesiId=${sesiB.id}&kelasId=${kelasB.id}`)))).toBe(403);
    expect(await status(adminA, () => leger(q('abc')))).toBe(404);
    expect(await status(adminA, () => rekap(new Request('http://uji/api/rekap?sesiId=abc&kelasId=1')))).toBe(404);
  });

  it('leger semua kelas (Tanpa Filter) hanya memuat kelas di grup admin', async () => {
    const periode = nilaiPeriode(periodeSesi(await prisma.sesiUjian.findUniqueOrThrow({ where: { id: sesiA.id } }), await daftarPeriode()));
    const kelasDiExcel = async (hp: Perangkat) => {
      const r = await hp.panggil(() => leger(new Request(`http://uji/api/admin/leger?${new URLSearchParams({ kelas: 'semua', periode, jenis: 'PTS' })}`)));
      expect(r.status).toBe(200);
      const buku = new ExcelJS.Workbook();
      await buku.xlsx.load(await r.arrayBuffer());
      const teks: string[] = [];
      buku.worksheets[0].getColumn(2).eachCell((c) => teks.push(String(c.value)));
      return teks;
    };
    const [namaA, namaB] = [(await prisma.kelas.findUniqueOrThrow({ where: { id: kelasA.id } })).nama, (await prisma.kelas.findUniqueOrThrow({ where: { id: kelasB.id } })).nama];
    const [isiA, isiB] = [await kelasDiExcel(adminA), await kelasDiExcel(adminB)];
    expect([isiA.includes(namaA), isiA.includes(namaB)]).toEqual([true, false]);
    expect([isiB.includes(namaA), isiB.includes(namaB)]).toEqual([false, true]);
  });

  it('reset password siswa grup B ditolak 403 dan password tidak berubah', async () => {
    const r = await bacaJson(await adminA.panggil(() => resetPassword(j('POST', '/x', { tipe: 'SISWA', id: siswaB.id }))));
    expect(r.status).toBe(403);
    expect(r.isi.pesan).toBe('Siswa ini di luar grup Anda.');
    expect((await prisma.siswa.findUniqueOrThrow({ where: { id: siswaB.id } })).passwordHash).toBe(siswaB.passwordHash);
  });

  it('Admin Grup B memiliki kelasnya sendiri, tetapi bukan kelas grup A', async () => {
    expect(await status(adminB, () => pantau(j('GET', '/x'), p(sesiB.id)))).toBe(200);
    expect(await status(adminB, () => pantau(j('GET', '/x'), p(sesiA.id)))).toBe(403);
  });

  it('id tidak sah di URL menjadi 404, bukan 500', async () => {
    for (const id of ['abc', '1.5', '0', '-3', String(ID_TAK_ADA * 10)]) {
      expect(await status(adminA, () => pantau(j('GET', '/x'), p(id))), `pantau ${id}`).toBe(404);
      expect(await status(adminA, () => aksiSesi(j('POST', '/x', { aksi: 'RESET_LOGIN' }), p(id))), `aksi ${id}`).toBe(404);
      await expect(adminA.panggil(() => HalamanPantau(halaman(Number(id))))).rejects.toThrow(jenisBukanDitemukan);
    }
    expect(await status(adminA, () => aksiSesi(j('POST', '/x', { aksi: 'RESET_LOGIN', pesertaId: 'abc' }), p(sesiA.id)))).toBe(404);
    await expect(adminA.panggil(() => HalamanLog({ params: Promise.resolve({ pesertaId: 'abc' }) }))).rejects.toThrow(jenisBukanDitemukan);
  });
});

describe('route khusus Admin Utama', () => {
  const KHUSUS_UTAMA = (): [string, () => Promise<Response>][] => [
    ['POST grup', () => tambahGrup(j('POST', '/x', { nama: `Peretas ${data.akhiran}` }))],
    ['PATCH grup', () => ubahGrup(j('PATCH', '/x', { nama: 'Peretas' }), p(grupA.id))],
    ['DELETE grup', () => hapusGrup(j('DELETE', '/x'), p(grupB.id))],
    ['POST guru', () => tambahGuru(j('POST', '/x', {}))],
    ['PATCH guru', () => ubahGuru(j('PATCH', '/x', {}), p(guruId))],
    ['DELETE guru', () => hapusGuru(j('DELETE', '/x'), p(guruId))],
    ['POST mapel', () => tambahMapel(j('POST', '/x', { nama: `Peretas ${data.akhiran}` }))],
    ['PATCH mapel', () => ubahMapel(j('PATCH', '/x', { nama: 'Peretas' }), p(mapelId))],
    ['DELETE mapel', () => hapusMapel(j('DELETE', '/x'), p(mapelId))],
    ['POST pengaturan', () => pengaturan(j('POST', '/x', { toleransiEditMenit: 29 }))],
    ['POST periode', () => tambahPeriode(j('POST', '/x', { tahunAjaran: `${T + 1}/${T + 2}`, semester: 'GANJIL', mulai: `${T + 1}-07-01`, selesai: `${T + 1}-12-20` }))],
    ['PATCH periode', () => ubahPeriode(j('PATCH', '/x', { tahunAjaran: `${T}/${T + 1}`, semester: 'GANJIL', mulai: `${T}-07-01`, selesai: `${T}-12-19` }), p(periodeId))],
    ['DELETE periode', () => hapusPeriode(j('DELETE', '/x'), p(periodeId))],
  ];

  it('Admin Grup ditolak 403 dan tidak ada data yang berubah', async () => {
    const pengaturanSebelum = await getPengaturan();
    for (const [nama, panggil] of KHUSUS_UTAMA()) expect(await status(adminA, panggil), nama).toBe(403);
    // Hitungan dibatasi ke nama dan id milik test ini, karena file test lain berjalan paralel di DB yang sama.
    expect(await prisma.grupKelas.count({ where: { nama: { contains: `Peretas ${data.akhiran}` } } })).toBe(0);
    expect(await prisma.mapel.count({ where: { nama: { contains: `Peretas ${data.akhiran}` } } })).toBe(0);
    expect(await prisma.periode.count({ where: { tahunAjaran: `${T + 1}/${T + 2}` } })).toBe(0);
    expect(await prisma.grupKelas.count({ where: { id: grupB.id } })).toBe(1);
    expect(await prisma.periode.count({ where: { id: periodeId } })).toBe(1);
    expect(await getPengaturan()).toEqual(pengaturanSebelum);
    expect((await prisma.grupKelas.findUniqueOrThrow({ where: { id: grupA.id } })).nama).not.toBe('Peretas');
    expect(await prisma.guru.count({ where: { id: guruId } })).toBe(1);
  });

  it('Admin Grup tidak bisa mengimpor guru atau mengunduh templat guru, tetapi templat siswa boleh', async () => {
    const form = new FormData();
    form.set('jenis', 'guru');
    form.set('mode', 'pratinjau');
    expect(await status(adminA, () => impor(new Request('http://uji/api/admin/impor', { method: 'POST', body: form })))).toBe(403);
    expect(await status(adminA, () => templat(new Request('http://uji/api/admin/impor/templat?jenis=guru')))).toBe(403);
    expect(await status(adminA, () => templat(new Request('http://uji/api/admin/impor/templat?jenis=siswa')))).toBe(200);
  });

  it('Admin Grup tidak bisa mereset password guru', async () => {
    const r = await bacaJson(await adminA.panggil(() => resetPassword(j('POST', '/x', { tipe: 'GURU', id: guruId }))));
    expect(r.status).toBe(403);
    expect(r.isi.pesan).toBe('Hanya Admin Utama yang dapat mereset password guru.');
  });

  it('Admin Utama bisa: lintas grup, mengelola grup, mapel, dan periode', async () => {
    expect(await status(utama, () => pantau(j('GET', '/x'), p(sesiA.id)))).toBe(200);
    expect(await status(utama, () => pantau(j('GET', '/x'), p(sesiB.id)))).toBe(200);
    const r = await utama.panggil(() => aksiSesi(j('POST', '/x', { aksi: 'RESET_LOGIN', pesertaId: pesertaB.id }), p(sesiB.id)));
    expect(r.status).toBe(200);
    await expect(utama.panggil(() => HalamanPantau(halaman(sesiB.id)))).resolves.toBeTruthy();

    const grup = await bacaJson(await utama.panggil(() => tambahGrup(j('POST', '/x', { nama: `Grup Utama ${data.akhiran}` }))));
    expect(grup.status).toBe(200);
    const grupBaru = await prisma.grupKelas.findFirstOrThrow({ where: { nama: `Grup Utama ${data.akhiran}` } });
    data.grupIds.push(grupBaru.id);
    expect(await status(utama, () => ubahGrup(j('PATCH', '/x', { nama: `Grup Utama2 ${data.akhiran}` }), p(grupBaru.id)))).toBe(200);
    expect(await status(utama, () => hapusGrup(j('DELETE', '/x'), p(grupBaru.id)))).toBe(200);

    const mapel = await bacaJson(await utama.panggil(() => tambahMapel(j('POST', '/x', { nama: `Mapel Utama ${data.akhiran}` }))));
    expect(mapel.status).toBe(200);
    const mapelBaru = await prisma.mapel.findFirstOrThrow({ where: { nama: `Mapel Utama ${data.akhiran}` } });
    data.mapelIds.push(mapelBaru.id);
    expect(await status(utama, () => hapusMapel(j('DELETE', '/x'), p(mapelBaru.id)))).toBe(200);

    expect(await status(utama, () => ubahPeriode(j('PATCH', '/x', { tahunAjaran: `${T}/${T + 1}`, semester: 'GANJIL', mulai: `${T}-07-01`, selesai: `${T}-12-19` }), p(periodeId)))).toBe(200);
    const kelasBaru = await bacaJson(await utama.panggil(() => tambahKelas(j('POST', '/x', { nama: `KU ${data.akhiran}`, tingkat: 'XI', jurusan: 'IPA', nomor: 98, grupId: grupB.id }))));
    expect(kelasBaru.status).toBe(200);
    const k = await prisma.kelas.findFirstOrThrow({ where: { nama: `KU ${data.akhiran}` } });
    data.kelasIds.push(k.id);
  });
});
