import ExcelJS from 'exceljs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Raka #9: alur kenaikan kelas (templat -> isi -> pratinjau -> simpan). Templat berisi semua siswa aktif di DB bersama, jadi sebelum diunggah
// semua baris yang bukan siswa uji dikosongkan; kelas dan siswa yang berubah hanya buatan test ini.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

import { POST as kenaikan } from '@/app/api/admin/kenaikan/route';
import { GET as templat } from '@/app/api/admin/kenaikan/templat/route';
import HalamanKenaikan from '@/app/admin/(app)/data/kenaikan/page';
import { terapkanKenaikan } from '@/lib/terapkanKenaikan';
import { DataUji, Perangkat, SOAL_CAMPURAN, bacaJson, menitDariSekarang, permintaanForm, prisma } from './bantu';

const data = new DataUji('kenaikan');
const nol = `0${Date.now()}`.slice(0, 12);
type Kelas = { id: number; nama: string };
let sekolah: Awaited<ReturnType<DataUji['buatSekolah']>>;
let [x1, xi1, xi2, xii1]: Kelas[] = [];
let utama: Perangkat;
let grup: Perangkat;
let adminId: number;
/** Nama siswa uji -> id. Diisi ulang sebelum setiap test. */
let siswa: Record<string, { id: number; nis: string; nisn: string | null }>;

const ISI_AWAL = () => [
  ['Zaki', x1, 1], ['Ani', x1, 2], ['Beni', x1, 3],
  ['Citra', xi1, 1], ['Dodi', xi1, 2],
  ['Eko', xii1, 1], ['Fitri', xii1, 2],
] as const;

beforeAll(async () => {
  sekolah = await data.buatSekolah();
  xi1 = sekolah.kelas;
  x1 = await data.buatKelas(sekolah.grup.id, { tingkat: 'X' });
  xi2 = await data.buatKelas(sekolah.grup.id);
  xii1 = await data.buatKelas(sekolah.grup.id, { tingkat: 'XII' });
  const admin = await data.buatAdmin({ peran: 'UTAMA' });
  adminId = admin.id;
  utama = await data.perangkatAdmin(admin.id);
  grup = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [sekolah.grup.id] })).id);
  siswa = {};
  for (const [nama, kelas] of ISI_AWAL()) {
    const s = await data.buatSiswa(kelas.id);
    const nis = `${nol}-${s.id}`;
    siswa[nama] = await prisma.siswa.update({ where: { id: s.id }, data: { nama, nis, nisn: nama === 'Beni' ? null : `00${s.id}` }, select: { id: true, nis: true, nisn: true } });
  }
});

beforeEach(async () => {
  for (const [nama, kelas, noUrut] of ISI_AWAL()) await prisma.siswa.update({ where: { id: siswa[nama].id }, data: { kelasId: kelas.id, status: 'AKTIF', noUrut } });
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

async function unduhTemplat() {
  const r = await utama.panggil(() => templat());
  expect(r.status).toBe(200);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await r.arrayBuffer());
  return wb;
}

/** Templat asli dari server, diisi menurut nama siswa uji. Siswa uji yang tidak disebut barisnya ikut dikosongkan. */
async function isiTemplat(isi: Record<string, [status: string, kelasBaru?: string]>) {
  const wb = await unduhTemplat();
  const ws = wb.getWorksheet('Data')!;
  const namaPerNis = new Map(Object.entries(siswa).map(([nama, s]) => [s.nis, nama]));
  for (let r = 2; r <= ws.rowCount; r++) {
    const baris = ws.getRow(r);
    const diisi = isi[namaPerNis.get(String(baris.getCell(1).value)) ?? ''];
    if (diisi) [baris.getCell(5).value, baris.getCell(6).value] = [diisi[0], diisi[1] ?? null];
    else for (let k = 1; k <= 6; k++) baris.getCell(k).value = null;
  }
  return wb;
}

async function unggah(wb: ExcelJS.Workbook, simpan = false, hp = utama) {
  const form = new FormData();
  form.append('berkas', new File([await wb.xlsx.writeBuffer()], 'kenaikan.xlsx'));
  if (simpan) form.append('simpan', '1');
  return bacaJson(await hp.panggil(() => kenaikan(permintaanForm('/api/admin/kenaikan', form))));
}

const keadaan = async () => {
  const rows = await prisma.siswa.findMany({ where: { id: { in: Object.values(siswa).map((s) => s.id) } }, select: { nama: true, kelasId: true, status: true, noUrut: true } });
  return Object.fromEntries(rows.map((s) => [s.nama, [s.kelasId, s.status, s.noUrut]]));
};
const barisBerkas = (wb: ExcelJS.Workbook) => {
  const ws = wb.getWorksheet('Data')!;
  return Array.from({ length: ws.rowCount - 1 }, (_, i) => Array.from({ length: 6 }, (_, k) => String(ws.getRow(i + 2).getCell(k + 1).value ?? '')));
};
const LENGKAP = (): Record<string, [string, string?]> => ({
  Zaki: ['Naik kelas', xi1.nama], Ani: ['Naik kelas', xi1.nama], Beni: ['Tinggal kelas'],
  Citra: ['Naik kelas', xii1.nama], Dodi: ['Tinggal kelas', xi2.nama],
  Eko: ['Lulus'], Fitri: ['Keluar'],
});

describe('templat', () => {
  it('memuat siswa aktif bertipe teks, dropdown di setiap baris, dan sheet Daftar kelas', async () => {
    await prisma.siswa.update({ where: { id: siswa.Fitri.id }, data: { status: 'LULUS' } });
    const wb = await unduhTemplat();
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Data', 'Daftar kelas', 'Petunjuk']);
    const ws = wb.getWorksheet('Data')!;
    const baris = barisBerkas(wb);
    expect(baris.filter((b) => b[0] === siswa.Ani.nis)).toEqual([[siswa.Ani.nis, siswa.Ani.nisn, 'Ani', x1.nama, '', '']]);
    expect(baris.some((b) => b[0] === siswa.Fitri.nis)).toBe(false);
    expect(baris.filter((b) => b[3] === x1.nama).map((b) => b[2])).toEqual(['Zaki', 'Ani', 'Beni']);
    const kelas = wb.getWorksheet('Daftar kelas')!;
    for (let r = 2; r <= ws.rowCount; r++) {
      const b = ws.getRow(r);
      expect(typeof b.getCell(1).value).toBe('string');
      expect(b.getCell(1).numFmt).toBe('@');
      expect(b.getCell(2).numFmt).toBe('@');
      expect(b.getCell(5).dataValidation).toMatchObject({ type: 'list', formulae: ['"Naik kelas,Tinggal kelas,Lulus,Pindah,Keluar"'] });
      expect(b.getCell(6).dataValidation.formulae[0]).toMatch(/^'Daftar kelas'!\$A\$2:\$A\$\d+$/);
    }
    expect(Array.from({ length: kelas.rowCount - 1 }, (_, i) => kelas.getRow(i + 2).getCell(1).value)).toEqual(expect.arrayContaining([x1.nama, xi1.nama, xi2.nama, xii1.nama]));
  });
});

describe('pratinjau dan simpan', () => {
  it('pratinjau meringkas tanpa mengubah data, dan menyebut siswa aktif yang tidak ada di berkas', async () => {
    const awal = await keadaan();
    const isi = LENGKAP();
    delete isi.Dodi;
    const r = await unggah(await isiTemplat(isi));
    expect(r.status).toBe(200);
    expect(r.isi).toMatchObject({ jumlahBaris: 6, jumlahValid: 6, galat: [], ringkasan: { perStatus: { NAIK: 3, TINGGAL: 1, LULUS: 1, PINDAH: 0, KELUAR: 1 } } });
    expect(r.isi.ringkasan.perpindahan).toContainEqual({ dari: x1.nama, ke: xi1.nama, jumlah: 2 });
    expect(r.isi.tidakAda).toContainEqual({ nis: siswa.Dodi.nis, nama: 'Dodi', kelas: xi1.nama });
    expect(r.isi.tidakAda.some((s: { nis: string }) => s.nis === siswa.Ani.nis)).toBe(false);
    expect(await keadaan()).toEqual(awal);
  });

  it('semua atau tidak: satu baris bergalat membatalkan semuanya', async () => {
    const awal = await keadaan();
    const r = await unggah(await isiTemplat({ ...LENGKAP(), Dodi: ['Lulus'] }), true);
    expect(r.status).toBe(409);
    expect(r.isi.galat).toHaveLength(1);
    expect(r.isi.galat[0].pesan).toMatch(/hanya untuk siswa kelas XII/);
    expect(await keadaan()).toEqual(awal);
  });

  it('simpan mengubah kelas, status, dan noUrut, mengakhiri sesi login yang keluar, dan berkas yang sama ditolak kedua kali', async () => {
    const [loginEko, loginAni] = [await data.buatSesiLogin(siswa.Eko.id), await data.buatSesiLogin(siswa.Ani.id)];
    const wb = await isiTemplat(LENGKAP());
    const r = await unggah(wb, true);
    expect(r).toMatchObject({ status: 200, isi: { ok: true, jumlah: 7, perStatus: { NAIK: 3, TINGGAL: 2, LULUS: 1, PINDAH: 0, KELUAR: 1 } } });
    const sesudah = await keadaan();
    expect(sesudah).toEqual({
      Ani: [xi1.id, 'AKTIF', 1],
      Zaki: [xi1.id, 'AKTIF', 2],
      Beni: [x1.id, 'AKTIF', 1],
      Dodi: [xi2.id, 'AKTIF', 1],
      Citra: [xii1.id, 'AKTIF', 1],
      Eko: [xii1.id, 'LULUS', 1],
      Fitri: [xii1.id, 'KELUAR', 2],
    });
    expect((await prisma.sesiLogin.findUniqueOrThrow({ where: { id: loginEko } })).aktif).toBe(false);
    expect((await prisma.sesiLogin.findUniqueOrThrow({ where: { id: loginAni } })).aktif).toBe(true);
    const log = await prisma.logAktivitas.findMany({ where: { kode: 'KENAIKAN_KELAS', aktorTipe: 'ADMIN', aktorId: String(adminId) } });
    expect(log.map((l) => l.data)).toEqual([{ jumlah: 7, NAIK: 3, TINGGAL: 2, LULUS: 1, PINDAH: 0, KELUAR: 1 }]);

    const ulang = await unggah(wb, true);
    expect(ulang.status).toBe(409);
    expect(ulang.isi.galat.length).toBeGreaterThanOrEqual(6);
    expect(await keadaan()).toEqual(sesudah);
  });

  it('dua admin menyimpan berkas yang sama bersamaan: tepat satu berhasil', async () => {
    for (let putaran = 0; putaran < 5; putaran++) {
      for (const [nama, kelas, noUrut] of ISI_AWAL()) await prisma.siswa.update({ where: { id: siswa[nama].id }, data: { kelasId: kelas.id, status: 'AKTIF', noUrut } });
      const baris = barisBerkas(await isiTemplat(LENGKAP()));
      const pelaku = { adminId, ctx: { ip: null, ua: null } };
      const hasil = await Promise.all([terapkanKenaikan(baris, pelaku), terapkanKenaikan(baris, pelaku)]);
      expect(hasil.filter((h) => h.galat === null)).toHaveLength(1);
      expect((await keadaan()).Ani).toEqual([xi1.id, 'AKTIF', 1]);
    }
  });

  it('siswa yang dipindahkan admin lain selagi berkas diterapkan tidak dikembalikan ke kelas lamanya', async () => {
    const baris = barisBerkas(await isiTemplat({ Ani: ['Naik kelas', xi1.nama] }));
    const luar = await data.buatSiswa(xii1.id);
    const tahan = () => {
      let lepas = () => {};
      return { janji: new Promise<void>((r) => (lepas = r)), lepas: () => lepas() };
    };
    const jeda = (ms: number) => new Promise((r) => setTimeout(r, ms));
    // PesertaSesi dibaca tepat setelah kunci pertama diambil, jadi menguncinya menahan penerapan di antara kunci dan pembacaan isi kelas.
    const [a, b] = [tahan(), tahan()];
    const kunciPeserta = prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`LOCK TABLE "PesertaSesi" IN ACCESS EXCLUSIVE MODE`;
        await a.janji;
      },
      { timeout: 15_000 },
    );
    await jeda(200);
    const terap = terapkanKenaikan(baris, { adminId, ctx: { ip: null, ua: null } });
    await jeda(300);
    await prisma.siswa.update({ where: { id: luar.id }, data: { kelasId: xi1.id } });
    const pindah = prisma.$transaction(
      async (tx) => {
        await tx.siswa.update({ where: { id: luar.id }, data: { kelasId: xi2.id } });
        await b.janji;
      },
      { timeout: 15_000 },
    );
    await jeda(100);
    a.lepas();
    await kunciPeserta;
    await jeda(300);
    b.lepas();
    await pindah;
    expect((await terap).galat).toBeNull();
    expect((await prisma.siswa.findUniqueOrThrow({ where: { id: luar.id } })).kelasId).toBe(xi2.id);
    await prisma.siswa.update({ where: { id: luar.id }, data: { kelasId: xii1.id, status: 'KELUAR' } });
  });

  it('sesi yang dibuat selagi berkas diterapkan ikut diperiksa setelah kunci diambil', async () => {
    const { paket } = await data.buatPaket(sekolah, SOAL_CAMPURAN);
    const sesi = await data.buatSesi(x1.id, { paketId: paket.id, mulai: menitDariSekarang(600), selesai: menitDariSekarang(690) });
    const baris = barisBerkas(await isiTemplat({ Ani: ['Naik kelas', xi1.nama] }));
    let lepas = () => {};
    const tahan = new Promise<void>((r) => (lepas = r));
    const buat = prisma.$transaction(
      async (tx) => {
        await tx.pesertaSesi.create({ data: { sesiId: sesi.id, siswaId: siswa.Ani.id, kelasId: x1.id, seed: 1 } });
        await tahan;
      },
      { timeout: 15_000 },
    );
    await new Promise((r) => setTimeout(r, 100));
    const terap = terapkanKenaikan(baris, { adminId, ctx: { ip: null, ua: null } });
    await new Promise((r) => setTimeout(r, 300));
    lepas();
    await buat;
    expect((await terap).galat?.[0].pesan).toMatch(/belum ditutup/);
    await prisma.sesiUjian.update({ where: { id: sesi.id }, data: { ditutupAt: new Date() } });
  });

  it('peserta sesi yang belum ditutup ditolak sampai sesinya ditutup', async () => {
    const { paket } = await data.buatPaket(sekolah, SOAL_CAMPURAN);
    const sesi = await data.buatSesi(x1.id, { paketId: paket.id, mulai: menitDariSekarang(600), selesai: menitDariSekarang(690) });
    await data.buatPeserta(sesi.id, siswa.Ani.id);
    const wb = await isiTemplat({ Ani: ['Naik kelas', xi1.nama] });
    expect((await unggah(wb)).isi.galat[0].pesan).toMatch(/belum ditutup/);
    await prisma.sesiUjian.update({ where: { id: sesi.id }, data: { ditutupAt: new Date() } });
    expect((await unggah(wb)).isi.galat).toEqual([]);
  });
});

describe('penolakan', () => {
  it('Admin Grup 403 dan belum login 401, untuk templat maupun unggahan', async () => {
    const wb = await isiTemplat(LENGKAP());
    const awal = await keadaan();
    for (const [hp, status] of [[grup, 403], [new Perangkat(), 401]] as const) {
      expect((await hp.panggil(() => templat())).status).toBe(status);
      expect((await unggah(wb, true, hp)).status).toBe(status);
    }
    expect(await keadaan()).toEqual(awal);
  });

  it('halaman kenaikan kelas: Admin Utama terbuka, Admin Grup dan belum login 404', async () => {
    expect(await utama.panggil(() => HalamanKenaikan())).toBeTruthy();
    for (const hp of [grup, new Perangkat()]) await expect(hp.panggil(() => HalamanKenaikan())).rejects.toMatchObject({ digest: expect.stringContaining('404') });
  });

  it('bukan form, bukan .xlsx, header lain, dan berkas kosong menjadi 400', async () => {
    const kirim = async (berkas?: File) => {
      const form = new FormData();
      if (berkas) form.append('berkas', berkas);
      return (await bacaJson(await utama.panggil(() => kenaikan(permintaanForm('/x', form))))).status;
    };
    expect(await kirim()).toBe(400);
    expect(await kirim(new File(['bukan excel'], 'a.xlsx'))).toBe(400);
    const lain = new ExcelJS.Workbook();
    lain.addWorksheet('Data').addRow(['NIS', 'Nama']);
    expect((await unggah(lain)).status).toBe(400);
    expect((await unggah(await isiTemplat({}))).status).toBe(400);
  });
});
