import ExcelJS from 'exceljs';
import { existsSync, mkdirSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// P3-08: retensi log siswa, pembersihan oleh admin, dan pembuangan catatan login. Penghapusannya permanen, jadi setiap fungsi global dipanggil dengan
// pembatas (id sesi/login/kunci milik test ini, folder sementara) dan `now` yang disuntikkan. UPLOAD_DIR diisi folder sementara sebelum modul dimuat.
const folderUji = await vi.hoisted(async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const p = await import('node:path');
  const folder = fs.mkdtempSync(p.join(os.tmpdir(), 'ujian-bersih-'));
  process.env.UPLOAD_DIR = folder;
  return folder;
});
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
// Form koreksi memakai useRouter; di luar app router cukup tiruan kosong untuk render statis.
vi.mock('next/navigation', async (asli) => ({ ...(await asli<typeof import('next/navigation')>()), useRouter: () => ({ refresh() {}, push() {}, replace() {} }) }));
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

import { GET as hitungRoute, POST as aksiRoute } from '@/app/api/admin/pembersihan/route';
import { GET as bacaGambar } from '@/app/api/gambar/[nama]/route';
import { POST as unggahGambar } from '@/app/api/unggah/route';
import HalamanKoreksi from '@/app/guru/(app)/koreksi/[sesiId]/[pesertaId]/page';
import HalamanNomor from '@/app/guru/(app)/koreksi/[sesiId]/nomor/[soalId]/page';
import { LogTimeline } from '@/components/LogTimeline';
import { buatExcelRekap } from '@/lib/excel';
import { aksiPerSesi, bersihkanFoto, bersihkanGambar, bersihkanSesiLogin, buangCatatanLogin, hitungPembersihan, retensiLog, type PelakuBersih } from '@/lib/pembersihan';
import { FOLDER_DASAR, simpanLampiran } from '@/lib/penyimpanan';
import { PESAN_FOTO_DIHAPUS, PESAN_LOG_DIHAPUS } from '@/lib/retensi';
import { DataUji, MENIT, PNG_KECIL, Perangkat, SOAL_CAMPURAN, bacaJson, params, permintaanForm, permintaanJson, prisma } from './bantu';

const HARI = 86_400_000;
const data = new DataUji('bersih');
const NOW = new Date();
const geser = (t: Date, ms: number) => new Date(t.getTime() + ms);

let sekolah: Awaited<ReturnType<DataUji['buatSekolah']>>;
let kelas2: { id: number; nama: string };
let paketId: number;
let soal: Awaited<ReturnType<DataUji['buatPaket']>>['soal'];
let utama: Perangkat;
let grup: Perangkat;
let guru: Perangkat;
let guruId: number;
let adminUtamaId: number;
let pelaku: PelakuBersih;

beforeAll(async () => {
  expect(FOLDER_DASAR).toBe(folderUji);
  expect(FOLDER_DASAR.startsWith(path.resolve(process.cwd(), 'data'))).toBe(false);
  sekolah = await data.buatSekolah();
  kelas2 = await data.buatKelas(sekolah.grup.id);
  const paket = await data.buatPaket(sekolah, SOAL_CAMPURAN);
  paketId = paket.paket.id;
  soal = paket.soal;
  const admin = await data.buatAdmin({ peran: 'UTAMA' });
  adminUtamaId = admin.id;
  utama = await data.perangkatAdmin(admin.id);
  grup = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [sekolah.grup.id] })).id);
  const g = await data.buatGuru([
    { mapelId: sekolah.mapel.id, kelasId: sekolah.kelas.id },
    { mapelId: sekolah.mapel.id, kelasId: kelas2.id },
  ]);
  guruId = g.id;
  guru = await data.perangkatGuru(g.id);
  pelaku = { aktorTipe: 'ADMIN', admin: { id: admin.id, nama: admin.nama }, ctx: { ip: null, ua: null } };
});

afterAll(async () => {
  await data.bersihkan();
  rmSync(folderUji, { recursive: true, force: true });
});

/** Sesi Reguler yang sudah ditutup, mulai `hariLalu` hari sebelum NOW. */
async function sesiTutup(kelasId: number, hariLalu: number, o: { sesiIndukId?: number; terbuka?: boolean } = {}) {
  const mulai = geser(NOW, -hariLalu * HARI);
  return data.buatSesi(kelasId, { paketId, mulai, selesai: geser(mulai, 90 * MENIT), ditutupAt: o.terbuka ? null : geser(mulai, 95 * MENIT), sesiIndukId: o.sesiIndukId });
}

async function pesertaHadir(sesiId: number, kelasId: number, isi: Record<string, unknown> = {}) {
  const siswa = await data.buatSiswa(kelasId);
  const p = await data.buatPeserta(sesiId, siswa.id, { kehadiran: 'HADIR', jamMasuk: geser(NOW, -HARI), jamKumpul: geser(NOW, -HARI + MENIT), caraKumpul: 'MANUAL', ...isi });
  return { siswa, peserta: p };
}

/** Log siswa yang biasa ada (3 boleh dihapus) dan riwayat nilai (2, dikecualikan). `waktu`: jam log (bawaan: sekarang); retensi hanya menghapus log sebelum kunci. */
async function isiLog(sesiId: number, siswaId: number, pesertaId: number, waktu?: Date) {
  const siswa = { aktorTipe: 'SISWA' as const, aktorId: String(siswaId), pesertaId, sesiId, waktu };
  await prisma.logAktivitas.createMany({
    data: [
      { ...siswa, kode: 'MASUK_UJIAN' },
      { ...siswa, kode: 'KELUAR_TAB', data: { urutan: 1 } },
      { ...siswa, kode: 'KEMBALI_TAB', data: { urutan: 1, durasiDetik: 30 } },
      { kode: 'NILAI_DIUBAH', aktorTipe: 'GURU', aktorId: String(guruId), pesertaId, sesiId, waktu, data: { lama: null, baru: 80, guru: 'Guru Uji' } },
      { kode: 'POIN_ESAI_DIUBAH', aktorTipe: 'GURU', aktorId: String(guruId), pesertaId, sesiId, waktu, data: { lama: null, baru: 2, guru: 'Guru Uji' } },
    ],
  });
}

const kodeLog = async (pesertaId: number) => (await prisma.logAktivitas.findMany({ where: { pesertaId }, orderBy: { id: 'asc' } })).map((l) => l.kode).sort();
const SEMUA_KODE = ['KELUAR_TAB', 'KEMBALI_TAB', 'MASUK_UJIAN', 'NILAI_DIUBAH', 'POIN_ESAI_DIUBAH'];
const RIWAYAT = ['NILAI_DIUBAH', 'POIN_ESAI_DIUBAH'];
const penanda = (sesiIds: number[], jenis: string) =>
  prisma.logAktivitas.findMany({ where: { kode: 'PEMBERSIHAN_DATA', sesiId: { in: sesiIds }, data: { path: ['jenis'], equals: jenis } }, orderBy: { id: 'asc' } });
const kunciKelas = (sesiId: number, kelasId: number, nilaiDikunciAt: Date | null) =>
  prisma.sesiKelas.update({ where: { sesiId_kelasId: { sesiId, kelasId } }, data: { nilaiDikunciAt, nilaiDikunciOleh: nilaiDikunciAt ? 'Guru Uji' : null } });

describe('retensi log siswa oleh penjadwal (7 hari setelah nilai dikunci)', () => {
  let induk: number;
  let susulan: number;
  let p1: { siswa: { id: number }; peserta: { id: number } };
  let p2: typeof p1;
  let p3: typeof p1;
  // Kunci di masa depan: penjadwal `npm run dev` tim (jam sungguhan) tidak pernah menganggap data ini sudah 7 hari, jadi hanya test ini yang menghapusnya.
  const T0 = geser(NOW, 2 * HARI);

  beforeAll(async () => {
    induk = (await sesiTutup(sekolah.kelas.id, 45)).id;
    await prisma.sesiKelas.create({ data: { sesiId: induk, kelasId: kelas2.id } });
    susulan = (await sesiTutup(sekolah.kelas.id, 44, { sesiIndukId: induk })).id;
    p1 = await pesertaHadir(induk, sekolah.kelas.id, { pelanggaran: 1, durasiKeluarDetik: 30, aktivitasKode: 'KEMBALI_TAB', aktivitasWaktu: geser(NOW, -HARI) });
    p2 = await pesertaHadir(susulan, sekolah.kelas.id, { aktivitasKode: 'KUMPUL_MANUAL', aktivitasWaktu: geser(NOW, -HARI) });
    p3 = await pesertaHadir(induk, kelas2.id, { aktivitasKode: 'NILAI_DIUBAH', aktivitasWaktu: geser(NOW, -HARI) });
    for (const [sesiId, p] of [[induk, p1], [susulan, p2], [induk, p3]] as const) await isiLog(sesiId, p.siswa.id, p.peserta.id);
    await prisma.logAktivitas.createMany({
      data: [
        { kode: 'SESI_DITUTUP', aktorTipe: 'SISTEM', sesiId: induk },
        { kode: 'LOGIN_BERHASIL', aktorTipe: 'SISWA', aktorId: String(p1.siswa.id), waktu: geser(NOW, -HARI) },
      ],
    });
    await kunciKelas(induk, sekolah.kelas.id, T0);
  });

  it('belum dihapus 1 ms sebelum 7 hari; tepat 7 hari dihapus untuk peserta kelas itu di induk dan susulannya', async () => {
    expect(await retensiLog({ now: geser(T0, 7 * HARI - 1), indukIds: [induk] })).toEqual({ kelas: 0, log: 0, gagal: 0 });
    expect(await kodeLog(p1.peserta.id)).toEqual(SEMUA_KODE);

    expect(await retensiLog({ now: geser(T0, 7 * HARI), indukIds: [induk] })).toEqual({ kelas: 1, log: 6, gagal: 0 });
    expect(await kodeLog(p1.peserta.id)).toEqual(RIWAYAT);
    expect(await kodeLog(p2.peserta.id)).toEqual(RIWAYAT);
    // Kelas lain yang belum dikunci tidak tersentuh; log tanpa peserta (sesi, login) tidak dihapus.
    expect(await kodeLog(p3.peserta.id)).toEqual(SEMUA_KODE);
    expect(await prisma.logAktivitas.count({ where: { kode: 'SESI_DITUTUP', sesiId: induk } })).toBe(1);
    expect(await prisma.logAktivitas.count({ where: { kode: 'LOGIN_BERHASIL', aktorId: String(p1.siswa.id) } })).toBe(1);
  });

  it('aktivitas Pantau dikosongkan, kecuali yang berasal dari riwayat nilai; jumlah pelanggaran dan durasi keluar tetap', async () => {
    expect(await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: p1.peserta.id } })).toMatchObject({ aktivitasKode: null, aktivitasWaktu: null, pelanggaran: 1, durasiKeluarDetik: 30 });
    expect(await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: p2.peserta.id } })).toMatchObject({ aktivitasKode: null });
    expect(await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: p3.peserta.id } })).toMatchObject({ aktivitasKode: 'NILAI_DIUBAH' });
  });

  it('mencatat PEMBERSIHAN_DATA per sesi, dan putaran berikutnya tidak menghapus atau mencatat apa pun lagi', async () => {
    const tanda = await penanda([induk, susulan], 'LOG_SISWA');
    expect(tanda.map((l) => [l.sesiId, l.aktorTipe, l.data])).toEqual([
      [induk, 'SISTEM', { jenis: 'LOG_SISWA', kelasId: sekolah.kelas.id, jumlah: 3 }],
      [susulan, 'SISTEM', { jenis: 'LOG_SISWA', kelasId: sekolah.kelas.id, jumlah: 3 }],
    ].sort((a, b) => Number(a[0]) - Number(b[0])));
    expect(await retensiLog({ now: geser(T0, 30 * HARI), indukIds: [induk] })).toEqual({ kelas: 0, log: 0, gagal: 0 });
    expect(await penanda([induk, susulan], 'LOG_SISWA')).toHaveLength(2);
  });

  it('lini masa dan sheet Pelanggaran menampilkan keterangan hanya untuk kelas yang lognya sudah dihapus', async () => {
    const html = (pesertaId: number) => LogTimeline({ pesertaId }).then((el) => renderToStaticMarkup(el));
    expect(await html(p1.peserta.id)).toContain(PESAN_LOG_DIHAPUS);
    expect(await html(p2.peserta.id)).toContain(PESAN_LOG_DIHAPUS);
    expect(await html(p3.peserta.id)).not.toContain(PESAN_LOG_DIHAPUS);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await buatExcelRekap(induk, sekolah.kelas.id, 'Uji')).buffer);
    const ws = wb.getWorksheet('Pelanggaran')!;
    const kepala = Array.from({ length: ws.rowCount }, (_, i) => i + 1).find((n) => ws.getRow(n).getCell(1).value === 'No. Urut')!;
    const baris = ws.getRow(kepala + 1);
    expect([baris.getCell(3).value, baris.getCell(4).value, baris.getCell(5).value]).toEqual([1, '00:30', PESAN_LOG_DIHAPUS]);
  });

  it('kunci yang dibuka membatalkan; kunci ulang memulai hitungan 7 hari dari awal', async () => {
    await kunciKelas(induk, kelas2.id, T0);
    await kunciKelas(induk, kelas2.id, null);
    expect(await retensiLog({ now: geser(T0, 30 * HARI), indukIds: [induk] })).toMatchObject({ log: 0 });
    const ulang = geser(T0, 5 * HARI);
    await kunciKelas(induk, kelas2.id, ulang);
    expect(await retensiLog({ now: geser(ulang, 7 * HARI - 1), indukIds: [induk] })).toMatchObject({ log: 0 });
    expect(await kodeLog(p3.peserta.id)).toEqual(SEMUA_KODE);
    expect(await retensiLog({ now: geser(ulang, 7 * HARI), indukIds: [induk] })).toEqual({ kelas: 1, log: 3, gagal: 0 });
    expect(await kodeLog(p3.peserta.id)).toEqual(RIWAYAT);
  });
});

describe('retensi log: susulan yang dibuat, berjalan, atau ditutup setelah nilai dikunci tidak disentuh', () => {
  // Contoh di tinjauan: kunci 1 Des, susulan dibuat 9 Des dan berjalan 10 Des, lalu putaran per jam berjalan di tengah ujian. Kunci di masa depan
  // (lihat T0 di atas) supaya penjadwal tim tidak menyapunya.
  const K = geser(NOW, 3 * HARI);
  let induk: number;
  let berjalan: number;
  let tutupSesudah: number;
  let pInduk: { siswa: { id: number }; peserta: { id: number } };
  let pBerjalan: typeof pInduk;
  let pTutup: typeof pInduk;

  beforeAll(async () => {
    induk = (await sesiTutup(sekolah.kelas.id, 30)).id;
    const mulai = geser(K, HARI);
    berjalan = (await data.buatSesi(sekolah.kelas.id, { paketId, mulai, selesai: geser(mulai, 90 * MENIT), sesiIndukId: induk })).id;
    tutupSesudah = (await data.buatSesi(sekolah.kelas.id, { paketId, mulai, selesai: geser(mulai, 90 * MENIT), ditutupAt: geser(mulai, 95 * MENIT), sesiIndukId: induk })).id;
    pInduk = await pesertaHadir(induk, sekolah.kelas.id, { aktivitasKode: 'KEMBALI_TAB', aktivitasWaktu: geser(NOW, -29 * HARI) });
    pBerjalan = await pesertaHadir(berjalan, sekolah.kelas.id, { aktivitasKode: 'KELUAR_TAB', aktivitasWaktu: geser(mulai, 10 * MENIT) });
    pTutup = await pesertaHadir(tutupSesudah, sekolah.kelas.id, { aktivitasKode: 'KUMPUL_MANUAL', aktivitasWaktu: geser(mulai, 80 * MENIT) });
    for (const [sesiId, p] of [[induk, pInduk], [berjalan, pBerjalan], [tutupSesudah, pTutup]] as const) await isiLog(sesiId, p.siswa.id, p.peserta.id);
    // Log peserta induk yang dicatat setelah kunci (mis. login direset saat nilai sudah dikunci) juga tidak dihapus.
    await prisma.logAktivitas.create({ data: { kode: 'RESET_LOGIN', aktorTipe: 'ADMIN', aktorId: String(adminUtamaId), pesertaId: pInduk.peserta.id, sesiId: induk, waktu: geser(K, 1000) } });
    await kunciKelas(induk, sekolah.kelas.id, K);
  });

  it('penjadwal hanya menghapus log sesi yang ditutup sebelum kunci, hanya yang dicatat sebelum kunci, dan penandanya hanya untuk sesi itu', async () => {
    expect(await retensiLog({ now: geser(K, 7 * HARI), indukIds: [induk] })).toEqual({ kelas: 1, log: 3, gagal: 0 });
    expect(await kodeLog(pInduk.peserta.id)).toEqual([...RIWAYAT, 'RESET_LOGIN'].sort());
    expect(await kodeLog(pBerjalan.peserta.id)).toEqual(SEMUA_KODE);
    expect(await kodeLog(pTutup.peserta.id)).toEqual(SEMUA_KODE);
    expect((await penanda([induk, berjalan, tutupSesudah], 'LOG_SISWA')).map((l) => l.sesiId)).toEqual([induk]);
    expect((await prisma.pesertaSesi.findMany({ where: { id: { in: [pBerjalan.peserta.id, pTutup.peserta.id] } }, orderBy: { id: 'asc' } })).map((p) => p.aktivitasKode)).toEqual([
      'KELUAR_TAB',
      'KUMPUL_MANUAL',
    ]);
    // Bukan kandidat lagi: putaran berikutnya tidak memproses kelas ini.
    expect(await retensiLog({ now: geser(K, 30 * HARI), indukIds: [induk] })).toEqual({ kelas: 0, log: 0, gagal: 0 });
  });

  it('aksi per sesi "Hapus log" melewati susulan yang belum ditutup atau ditutup setelah kunci, dengan alasannya', async () => {
    const hasil = await aksiPerSesi('LOG_SISWA', [berjalan, tutupSesudah], { now: geser(K, 30 * HARI), admin: { id: adminUtamaId, nama: 'Admin Uji' }, grupIds: [sekolah.grup.id], ctx: { ip: null, ua: null } });
    expect(hasil.map((h) => [h.sesiId, h.dihapus])).toEqual([
      [berjalan, false],
      [tutupSesudah, false],
    ]);
    expect(hasil[0].keterangan).toMatch(/sesi belum ditutup/);
    expect(hasil[1].keterangan).toMatch(/sesi ditutup setelah nilai dikunci/);
    expect(await kodeLog(pBerjalan.peserta.id)).toEqual(SEMUA_KODE);
    expect(await kodeLog(pTutup.peserta.id)).toEqual(SEMUA_KODE);
    expect(await penanda([berjalan, tutupSesudah], 'LOG_SISWA')).toHaveLength(0);
  });
});

describe('pembuangan catatan login oleh penjadwal', () => {
  it('PercobaanLogin lebih dari 1 hari dan Captcha kedaluwarsa, hanya dalam pembatas', async () => {
    const kunci = `akun:SISWA:#bersih-${data.akhiran}`;
    await prisma.percobaanLogin.createMany({
      data: [
        { kunci, berhasil: false, waktu: geser(NOW, -HARI - 1) },
        { kunci, berhasil: false, waktu: geser(NOW, -HARI) },
      ],
    });
    const lama = `uji-bersih-${data.akhiran}-lama`;
    const baru = `uji-bersih-${data.akhiran}-baru`;
    data.captchaIds.push(lama, baru);
    await prisma.captcha.createMany({ data: [{ id: lama, jawaban: 'A', expiresAt: geser(NOW, -1) }, { id: baru, jawaban: 'B', expiresAt: geser(NOW, MENIT) }] });
    expect(await buangCatatanLogin({ now: NOW, kunci: [kunci], captchaIds: [lama, baru] })).toEqual({ percobaan: 1, captcha: 1 });
    expect(await prisma.percobaanLogin.count({ where: { kunci } })).toBe(1);
    expect((await prisma.captcha.findMany({ where: { id: { in: [lama, baru] } } })).map((c) => c.id)).toEqual([baru]);
    await prisma.percobaanLogin.deleteMany({ where: { kunci } });
  });
});

describe('pembersihan admin: sesi login dan gambar soal', () => {
  it('sesi login: hanya yang lastSeen lebih dari 14 hari lalu', async () => {
    const ids = await Promise.all([1, 2, 3].map(() => data.buatSesiLogin(adminUtamaId, 'ADMIN')));
    await prisma.sesiLogin.update({ where: { id: ids[0] }, data: { lastSeen: geser(NOW, -14 * HARI - 1), aktif: false } });
    await prisma.sesiLogin.update({ where: { id: ids[1] }, data: { lastSeen: geser(NOW, -14 * HARI) } });
    await prisma.sesiLogin.update({ where: { id: ids[2] }, data: { aktif: false } });
    expect((await hitungPembersihan({ now: NOW, sesiLoginIds: ids, sesiIds: [] })).sesiLogin).toEqual({ jumlah: 1 });
    expect(await prisma.sesiLogin.count({ where: { id: { in: ids } } })).toBe(3);
    expect(await bersihkanSesiLogin({ now: NOW, pelaku, ids })).toEqual({ jumlah: 1 });
    expect((await prisma.sesiLogin.findMany({ where: { id: { in: ids } } })).map((s) => s.id).sort()).toEqual([ids[1], ids[2]].sort());
  });

  it('gambar: > 14 hari, berpola unggahan, dan tidak dirujuk soal mana pun (termasuk kolom string lama)', async () => {
    const dasar = path.join(folderUji, 'gambar-uji');
    mkdirSync(path.join(dasar, 'sub'), { recursive: true });
    const nama = (n: number) => `g${guruId}-${1700000000000 + n}-${String(n).padStart(8, '0')}.png`;
    const tua = geser(NOW, -14 * HARI - 1000);
    const tulis = (f: string, waktu: Date) => {
      writeFileSync(path.join(dasar, f), 'gambar');
      utimesSync(path.join(dasar, f), waktu, waktu);
    };
    tulis(nama(1), tua); // tak terpakai: dihapus
    tulis(nama(2), tua); // dirujuk soal
    tulis(nama(3), geser(NOW, -14 * HARI + 60_000)); // belum 14 hari
    tulis(nama(4), tua); // dirujuk kolom string lama
    tulis('contoh-aset.png', tua); // bukan pola unggahan
    writeFileSync(path.join(dasar, 'sub', nama(5)), 'x');
    utimesSync(path.join(dasar, 'sub', nama(5)), tua, tua);
    await prisma.soal.update({ where: { id: soal[0].id }, data: { gambar: [nama(2)] } });
    await prisma.soal.update({ where: { id: soal[1].id }, data: { gambar: JSON.stringify([nama(4)]) } });

    expect((await hitungPembersihan({ now: NOW, dasar, sesiLoginIds: [], sesiIds: [] })).gambar).toEqual({ jumlah: 1, ukuran: 6 });
    expect(existsSync(path.join(dasar, nama(1)))).toBe(true);
    expect(await bersihkanGambar({ now: NOW, pelaku, dasar })).toEqual({ jumlah: 1, ukuran: 6, gagal: 0 });
    expect([1, 2, 3, 4].map((n) => existsSync(path.join(dasar, nama(n))))).toEqual([false, true, true, true]);
    expect(existsSync(path.join(dasar, 'contoh-aset.png'))).toBe(true);
    expect(existsSync(path.join(dasar, 'sub', nama(5)))).toBe(true);
    const log = await prisma.logAktivitas.findFirstOrThrow({ where: { kode: 'PEMBERSIHAN_DATA', aktorTipe: 'ADMIN', aktorId: String(adminUtamaId), data: { path: ['jenis'], equals: 'GAMBAR_SOAL' } } });
    expect(log.data).toEqual({ jenis: 'GAMBAR_SOAL', jumlah: 1, ukuran: 6, gagal: 0 });
    await prisma.soal.updateMany({ where: { id: { in: [soal[0].id, soal[1].id] } }, data: { gambar: [] } });
  });

  it('P3-16: unggah lalu tampilkan gambar soal tetap berjalan lewat penyimpanan.ts', async () => {
    const form = new FormData();
    form.set('berkas', new File([PNG_KECIL], 'a.png', { type: 'image/png' }));
    const r = await bacaJson(await guru.panggil(() => unggahGambar(permintaanForm('/api/unggah', form))));
    expect(r.status).toBe(200);
    expect(r.isi.nama).toMatch(new RegExp(`^g${guruId}-\\d+-[a-f0-9]{8}\\.png$`));
    expect(existsSync(path.join(folderUji, r.isi.nama))).toBe(true);
    const g = await guru.panggil(() => bacaGambar(new Request('http://uji/api/gambar/x'), params({ nama: r.isi.nama })));
    expect(g.status).toBe(200);
    expect(new Uint8Array(await g.arrayBuffer())).toEqual(PNG_KECIL);
    expect((await guru.panggil(() => bacaGambar(new Request('http://uji/api/gambar/x'), params({ nama: '..%2F..%2Fetc%2Fpasswd' })))).status).toBe(404);
  });
});

describe('pembersihan admin: foto hitungan (14 hari setelah semua kelas dikunci)', () => {
  const L = geser(NOW, -20 * HARI);
  let siap: { sesiId: number; pesertaId: number };
  let susulanTerbuka: number;
  let kelasBelum: number;
  let yatim: number;
  let yatimBaru: number;
  let dipurge: number;
  let tutupSesudahKunci: number;
  const jalurSesi = (sesiId: number) => path.join(folderUji, 'lampiran', String(sesiId));
  /** File di folder sesi dibuat tua (mtime 30 hari lalu), supaya lolos syarat umur file yatim. */
  const tuakan = (sesiId: number) => {
    const tua = geser(NOW, -30 * HARI);
    for (const f of readdirSync(jalurSesi(sesiId))) utimesSync(path.join(jalurSesi(sesiId), f), tua, tua);
  };

  async function sesiBerfoto(kelasId: number, o: { sesiIndukId?: number; terbuka?: boolean } = {}) {
    const sesi = await sesiTutup(kelasId, 25, o);
    const { peserta } = await pesertaHadir(sesi.id, kelasId);
    const file = await simpanLampiran(sesi.id, PNG_KECIL, 'png');
    await prisma.lampiranHitungan.create({ data: { pesertaId: peserta.id, namaFile: file, namaAsli: 'a.png', mime: 'image/png', ukuran: PNG_KECIL.length } });
    return { sesiId: sesi.id, pesertaId: peserta.id };
  }

  beforeAll(async () => {
    // Soal esai dijadikan soal hitungan supaya koreksi per nomor menampilkan foto (atau keterangannya).
    await prisma.soal.update({ where: { id: soal.find((s) => s.tipe === 'ESAI')!.id }, data: { hitungan: true } });
    siap = await sesiBerfoto(sekolah.kelas.id);
    await simpanLampiran(siap.sesiId, PNG_KECIL, 'png'); // sisa file tanpa baris
    await kunciKelas(siap.sesiId, sekolah.kelas.id, L);
    susulanTerbuka = (await sesiBerfoto(sekolah.kelas.id)).sesiId;
    await kunciKelas(susulanTerbuka, sekolah.kelas.id, L);
    await sesiTutup(sekolah.kelas.id, 24, { sesiIndukId: susulanTerbuka, terbuka: true });
    kelasBelum = (await sesiBerfoto(sekolah.kelas.id)).sesiId;
    await prisma.sesiKelas.create({ data: { sesiId: kelasBelum, kelasId: kelas2.id } });
    await kunciKelas(kelasBelum, sekolah.kelas.id, L);
    yatim = (await sesiBerfoto(sekolah.kelas.id)).sesiId;
    await prisma.sesiUjian.delete({ where: { id: yatim } });
    tuakan(yatim);
    // Sesi yang tidak ada di database ini, tetapi file-nya baru (mis. UPLOAD_DIR dipakai bersama database lain): tidak pernah dihitung atau dihapus.
    yatimBaru = (await sesiBerfoto(sekolah.kelas.id)).sesiId;
    await prisma.sesiUjian.delete({ where: { id: yatimBaru } });
    dipurge = (await sesiBerfoto(sekolah.kelas.id)).sesiId;
    await prisma.lampiranHitungan.deleteMany({ where: { peserta: { sesiId: dipurge } } });
    await prisma.sesiUjian.update({ where: { id: dipurge }, data: { rincianDihapusAt: NOW } });
    tuakan(dipurge);
    // Nilai dikunci 20 hari lalu, tetapi susulannya ditutup 10 hari lalu: foto induknya baru boleh dihapus 14 hari setelah susulan ditutup.
    tutupSesudahKunci = (await sesiBerfoto(sekolah.kelas.id)).sesiId;
    await kunciKelas(tutupSesudahKunci, sekolah.kelas.id, L);
    const mulaiSusulan = geser(NOW, -10 * HARI - 95 * MENIT);
    await data.buatSesi(sekolah.kelas.id, { paketId, mulai: mulaiSusulan, selesai: geser(mulaiSusulan, 90 * MENIT), ditutupAt: geser(NOW, -10 * HARI), sesiIndukId: tutupSesudahKunci });
  });

  const semua = () => [siap.sesiId, susulanTerbuka, kelasBelum, yatim, yatimBaru, dipurge, tutupSesudahKunci];
  const yatimLama = { jumlah: 2, ukuran: 2 * PNG_KECIL.length };

  it('hitungan: sisa folder sesi yang dihapus atau dipurge ikut bila file-nya > 14 hari (dipisah di `yatim`); sesi siap tepat 14 hari setelah kunci; tidak menghapus apa pun', async () => {
    const hitung = (now: Date) => hitungPembersihan({ now, sesiIds: semua(), sesiLoginIds: [] }).then((h) => h.foto);
    expect(await hitung(geser(L, 14 * HARI - 1))).toEqual({ jumlah: 2, ukuran: 2 * PNG_KECIL.length, sesi: 2, yatim: yatimLama });
    expect(await hitung(geser(L, 14 * HARI))).toEqual({ jumlah: 4, ukuran: 4 * PNG_KECIL.length, sesi: 3, yatim: yatimLama });
    expect(await prisma.lampiranHitungan.count({ where: { peserta: { sesiId: siap.sesiId } } })).toBe(1);
    for (const id of semua()) expect(existsSync(jalurSesi(id))).toBe(true);
  });

  it('susulan yang ditutup setelah kunci: 14 hari dihitung dari jam tutupnya', async () => {
    const hitung = (now: Date) => hitungPembersihan({ now, sesiIds: [tutupSesudahKunci], sesiLoginIds: [] }).then((h) => h.foto.sesi);
    expect(await hitung(NOW)).toBe(0);
    expect(await hitung(geser(NOW, 4 * HARI - 1))).toBe(0);
    expect(await hitung(geser(NOW, 4 * HARI))).toBe(1);
    const [h] = await aksiPerSesi('FOTO_HITUNGAN', [tutupSesudahKunci], { now: NOW, admin: { id: adminUtamaId, nama: 'Admin Uji' }, grupIds: [sekolah.grup.id], ctx: { ip: null, ua: null } });
    expect(h).toMatchObject({ dihapus: false, keterangan: expect.stringMatching(/^belum 14 hari sejak sesi terakhir di keluarganya ditutup/) });
    expect(await prisma.lampiranHitungan.count({ where: { peserta: { sesiId: tutupSesudahKunci } } })).toBe(1);
  });

  it('aksi massal menghapus baris dan file yang siap, dengan penanda; sesi lain dan file yatim yang masih baru utuh', async () => {
    expect(await bersihkanFoto({ now: NOW, pelaku, sesiIds: semua() })).toEqual({ jumlah: 4, ukuran: 4 * PNG_KECIL.length, sesi: 3, gagal: 0 });
    expect(await prisma.lampiranHitungan.count({ where: { peserta: { sesiId: siap.sesiId } } })).toBe(0);
    for (const id of [siap.sesiId, yatim, dipurge]) expect(existsSync(jalurSesi(id))).toBe(false);
    expect(readdirSync(jalurSesi(yatimBaru))).toHaveLength(1);
    for (const id of [susulanTerbuka, kelasBelum, tutupSesudahKunci]) {
      expect(await prisma.lampiranHitungan.count({ where: { peserta: { sesiId: id } } })).toBe(1);
      expect(existsSync(jalurSesi(id))).toBe(true);
    }
    expect((await penanda([siap.sesiId], 'FOTO_HITUNGAN')).map((l) => l.data)).toEqual([{ jenis: 'FOTO_HITUNGAN', jumlah: 1 }]);
  });

  it('halaman koreksi menampilkan keterangan, bukan tautan foto', async () => {
    const kelas = Promise.resolve({ kelas: String(sekolah.kelas.id) });
    const sesiId = String(siap.sesiId);
    const hitungan = soal.find((s) => s.tipe === 'ESAI')!;
    for (const buka of [
      () => HalamanKoreksi({ params: Promise.resolve({ sesiId, pesertaId: String(siap.pesertaId) }), searchParams: kelas }),
      () => HalamanNomor({ params: Promise.resolve({ sesiId, soalId: String(hitungan.id) }), searchParams: kelas }),
    ]) {
      const html = renderToStaticMarkup(await guru.panggil(buka));
      expect(html).toContain(PESAN_FOTO_DIHAPUS);
      expect(html).not.toContain('/api/lampiran/');
    }
  });
});

describe('API pembersihan: hak akses dan aksi per sesi', () => {
  const kirim = (hp: Perangkat, isi: unknown) => hp.panggil(() => aksiRoute(permintaanJson('/api/admin/pembersihan', 'POST', isi))).then(bacaJson);

  it('hitungan hanya untuk Admin Utama', async () => {
    expect((await new Perangkat().panggil(() => hitungRoute())).status).toBe(401);
    expect((await grup.panggil(() => hitungRoute())).status).toBe(403);
    const r = await bacaJson(await utama.panggil(() => hitungRoute()));
    expect(r.status).toBe(200);
    expect(Object.keys(r.isi).sort()).toEqual(['foto', 'gambar', 'sesiLogin']);
  });

  it('aksi massal hanya Admin Utama; isian tidak sah ditolak', async () => {
    expect((await new Perangkat().panggil(() => aksiRoute(permintaanJson('/api/admin/pembersihan', 'POST', { jenis: 'SESI_LOGIN' })))).status).toBe(401);
    for (const jenis of ['GAMBAR_SOAL', 'SESI_LOGIN', 'FOTO_HITUNGAN']) expect((await kirim(grup, { jenis })).status).toBe(403);
    expect((await kirim(utama, { jenis: 'SEMUA' })).status).toBe(400);
    expect((await kirim(grup, { aksi: 'HAPUS_SEMUA', sesiIds: [1] })).status).toBe(400);
    expect((await kirim(grup, { aksi: 'LOG_SISWA', sesiIds: [] })).status).toBe(400);
    expect((await kirim(grup, { aksi: 'LOG_SISWA', sesiIds: ['1'] })).status).toBe(400);
  });

  it('Admin Grup: hapus log dan hapus sesi dalam cakupannya; yang tidak memenuhi syarat atau di luar grup dilewati dengan alasan', async () => {
    const tujuhHari = await sesiTutup(sekolah.kelas.id, 10);
    const p = await pesertaHadir(tujuhHari.id, sekolah.kelas.id);
    await isiLog(tujuhHari.id, p.siswa.id, p.peserta.id, geser(NOW, -10 * HARI));
    const baruDikunci = await sesiTutup(sekolah.kelas.id, 3);
    await kunciKelas(baruDikunci.id, sekolah.kelas.id, geser(NOW, -2 * HARI));
    const grupLain = await prisma.grupKelas.create({ data: { nama: `Grup Lain ${data.akhiran}` } });
    data.grupIds.push(grupLain.id);
    const luar = await sesiTutup((await data.buatKelas(grupLain.id)).id, 10);
    const tidakAda = 2_000_000_000;

    // Kunci dipasang tepat sebelum aksi, supaya penjadwal tim tidak sempat menghapus lognya lebih dulu.
    await kunciKelas(tujuhHari.id, sekolah.kelas.id, geser(NOW, -8 * HARI));
    const log = await kirim(grup, { aksi: 'LOG_SISWA', sesiIds: [tujuhHari.id, baruDikunci.id, luar.id, tidakAda] });
    expect(log.status).toBe(200);
    expect(log.isi.hasil.map((h: { sesiId: number; dihapus: boolean; jumlah?: number }) => [h.sesiId, h.dihapus, h.jumlah ?? null])).toEqual([
      [tujuhHari.id, true, 3],
      [baruDikunci.id, false, null],
      [luar.id, false, null],
      [tidakAda, false, null],
    ]);
    expect(log.isi.hasil[1].keterangan).toMatch(/baru 2 hari sejak nilai dikunci/);
    // Sesi grup lain dan sesi yang tidak ada tidak bisa dibedakan: judul dan pesannya sama.
    for (const [i, id] of [[2, luar.id], [3, tidakAda]]) {
      expect(log.isi.hasil[i]).toMatchObject({ judul: `Sesi #${id}`, keterangan: 'Sesi tidak ditemukan atau di luar grup Anda' });
    }
    expect(log.isi.hasil[0].judul).toContain(sekolah.mapel.nama);
    expect(await kodeLog(p.peserta.id)).toEqual(RIWAYAT);

    const foto = await kirim(grup, { aksi: 'FOTO_HITUNGAN', sesiIds: [tujuhHari.id] });
    expect(foto.isi.hasil[0]).toMatchObject({ dihapus: false, keterangan: expect.stringMatching(/^belum 14 hari/) });

    const kosong = await data.buatSesi(sekolah.kelas.id, { paketId, mulai: geser(NOW, 2 * HARI), selesai: geser(NOW, 2 * HARI + 90 * MENIT) });
    const hapus = await kirim(grup, { aksi: 'HAPUS_SESI', sesiIds: [kosong.id, tujuhHari.id] });
    expect(hapus.isi.hasil.map((h: { dihapus: boolean }) => h.dihapus)).toEqual([true, false]);
    expect(hapus.isi.hasil[1].keterangan).toMatch(/Sudah ada siswa yang masuk/);
    expect(await prisma.sesiUjian.count({ where: { id: kosong.id } })).toBe(0);
    expect(await prisma.sesiUjian.count({ where: { id: tujuhHari.id } })).toBe(1);
  });

  it('sesi lama lintas grup: Admin Grup tidak boleh menghapus log atau foto kelas grup lain; Admin Utama boleh', async () => {
    const grupLain = await prisma.grupKelas.create({ data: { nama: `Grup Lintas ${data.akhiran}` } });
    data.grupIds.push(grupLain.id);
    const kelasLuar = await data.buatKelas(grupLain.id);
    // Dibuat langsung di database: aplikasi sekarang menolak sesi lintas grup.
    const lintas = await sesiTutup(sekolah.kelas.id, 30);
    await prisma.sesiKelas.create({ data: { sesiId: lintas.id, kelasId: kelasLuar.id } });
    const dalam = await pesertaHadir(lintas.id, sekolah.kelas.id);
    const luarGrup = await pesertaHadir(lintas.id, kelasLuar.id);
    await isiLog(lintas.id, dalam.siswa.id, dalam.peserta.id, geser(NOW, -30 * HARI));
    await isiLog(lintas.id, luarGrup.siswa.id, luarGrup.peserta.id, geser(NOW, -30 * HARI));
    const file = await simpanLampiran(lintas.id, PNG_KECIL, 'png');
    await prisma.lampiranHitungan.create({ data: { pesertaId: luarGrup.peserta.id, namaFile: file, namaAsli: 'a.png', mime: 'image/png', ukuran: PNG_KECIL.length } });
    const kunci = geser(NOW, -20 * HARI);
    await kunciKelas(lintas.id, sekolah.kelas.id, kunci);
    await kunciKelas(lintas.id, kelasLuar.id, kunci);

    for (const aksi of ['LOG_SISWA', 'FOTO_HITUNGAN']) {
      const r = await kirim(grup, { aksi, sesiIds: [lintas.id] });
      expect(r.isi.hasil[0], aksi).toEqual({ sesiId: lintas.id, judul: `Sesi #${lintas.id}`, dihapus: false, keterangan: 'Sesi tidak ditemukan atau di luar grup Anda' });
    }
    expect(await kodeLog(dalam.peserta.id)).toEqual(SEMUA_KODE);
    expect(await kodeLog(luarGrup.peserta.id)).toEqual(SEMUA_KODE);
    expect(await prisma.lampiranHitungan.count({ where: { pesertaId: luarGrup.peserta.id } })).toBe(1);

    const r = await kirim(utama, { aksi: 'LOG_SISWA', sesiIds: [lintas.id] });
    expect(r.isi.hasil[0]).toMatchObject({ dihapus: true, jumlah: 6 });
    expect(await kodeLog(luarGrup.peserta.id)).toEqual(RIWAYAT);
  });
});
