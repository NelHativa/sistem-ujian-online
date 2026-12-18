import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Raka #9 langkah 1: ekspor nilai satu tahun ajaran. Tahun uji jauh di masa depan, jadi sesi lain di DB bersama tidak ikut terbaca.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

import { GET as ekspor } from '@/app/api/admin/ekspor-nilai/route';
import { daftarTahunAjaran } from '@/lib/keluargaSesi';
import { DataUji, Perangkat, SOAL_CAMPURAN, permintaanJson, prisma, tahunDasarUji } from './bantu';

const data = new DataUji('eksporNilai');
const T = tahunDasarUji('eksporNilai');
const TA = `${T}/${T + 1}`;
let utama: Perangkat;
let grup: Perangkat;
let kelasA: { id: number; nama: string };
let mapel: string;
const siswa: { id: number; nis: string; nisn: string | null; nama: string }[] = [];

const unduh = (hp: Perangkat, tahun: string) => hp.panggil(() => ekspor(permintaanJson(`/api/admin/ekspor-nilai?tahun=${encodeURIComponent(tahun)}`, 'GET')));

beforeAll(async () => {
  const sekolah = await data.buatSekolah();
  kelasA = sekolah.kelas;
  mapel = sekolah.mapel.nama;
  const kelasB = await data.buatKelas(sekolah.grup.id);
  const { paket } = await data.buatPaket(sekolah, SOAL_CAMPURAN);
  utama = await data.perangkatAdmin((await data.buatAdmin({ peran: 'UTAMA' })).id);
  grup = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [sekolah.grup.id] })).id);
  for (const [semester, mulai, selesai] of [['GANJIL', `${T}-07-01`, `${T}-12-31`], ['GENAP', `${T + 1}-01-01`, `${T + 1}-06-30`]] as const) {
    data.periodeIds.push((await prisma.periode.create({ data: { tahunAjaran: TA, semester, mulai: new Date(mulai), selesai: new Date(selesai) } })).id);
  }
  const jam = (tanggal: string) => ({ mulai: new Date(`${tanggal}T01:00:00Z`), selesai: new Date(`${tanggal}T02:00:00Z`), ditutupAt: new Date(`${tanggal}T02:05:00Z`) });
  for (let i = 0; i < 4; i++) siswa.push(await data.buatSiswa(kelasA.id));
  await prisma.siswa.update({ where: { id: siswa[0].id }, data: { nis: `0${siswa[0].nis}` } });
  siswa[0].nis = `0${siswa[0].nis}`;

  const reguler = await data.buatSesi(kelasA.id, { paketId: paket.id, ...jam(`${T + 1}-06-20`) });
  // Susulan jatuh di tahun ajaran berikutnya, tetapi tetap milik tahun ajaran induknya.
  const susulan = await data.buatSesi(kelasA.id, { paketId: paket.id, sesiIndukId: reguler.id, ...jam(`${T + 1}-07-05`) });
  const hadir = { kehadiran: 'HADIR', jamMasuk: new Date(`${T + 1}-06-20T01:00:00Z`) } as const;
  await data.buatPeserta(reguler.id, siswa[0].id, { ...hadir, nilai: { create: { nilaiAkhir: 0 } } });
  await data.buatPeserta(reguler.id, siswa[1].id, hadir);
  await data.buatPeserta(reguler.id, siswa[2].id, { kehadiran: 'TIDAK_HADIR' });
  await data.buatPeserta(reguler.id, siswa[3].id, { kehadiran: 'TIDAK_HADIR' });
  await data.buatPeserta(susulan.id, siswa[3].id, { ...hadir, nilai: { create: { nilaiAkhir: 77 } } });
  // Siswa sudah pindah kelas sesudah ujian: ekspor tetap memakai kelas saat ujian.
  await prisma.siswa.update({ where: { id: siswa[0].id }, data: { kelasId: kelasB.id } });
  // Sesi tahun berikutnya tidak ikut.
  const lain = await data.buatSesi(kelasA.id, { paketId: paket.id, ...jam(`${T + 1}-08-01`) });
  await data.buatPeserta(lain.id, siswa[1].id, hadir);
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('ekspor nilai satu tahun ajaran', () => {
  it('satu baris per siswa per keluarga sesi, dengan keterangan dan kelas saat ujian', async () => {
    const r = await unduh(utama, TA);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-disposition')).toContain(`Nilai_${T}-${T + 1}.xlsx`);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await r.arrayBuffer());
    const ws = wb.getWorksheet('Nilai')!;
    const baris = Array.from({ length: ws.rowCount }, (_, i) => Array.from({ length: 10 }, (_, k) => ws.getRow(i + 1).getCell(k + 1).value ?? ''));
    expect(baris[0]).toEqual(['NISN', 'NIS', 'Nama', 'Kelas', 'Mata pelajaran', 'Jenis ujian', 'Semester', 'Tanggal ujian', 'Nilai akhir', 'Keterangan']);
    const umum = [kelasA.nama, mapel, 'PTS', 'Genap'];
    const identitas = (i: number) => [siswa[i].nisn, siswa[i].nis, siswa[i].nama];
    expect(baris.slice(1)).toEqual([
      [...identitas(0), ...umum, `20 Jun ${T + 1}`, 0, ''],
      [...identitas(1), ...umum, `20 Jun ${T + 1}`, '', 'Belum dinilai'],
      [...identitas(2), ...umum, `20 Jun ${T + 1}`, '', 'Tidak hadir'],
      [...identitas(3), ...umum, `05 Jul ${T + 1}`, 77, ''],
    ]);
    expect(typeof ws.getCell('B2').value).toBe('string');
    expect(ws.getCell('B2').numFmt).toBe('@');
    expect(ws.autoFilter).toBeTruthy();
    expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
  });

  it('daftar tahun ajaran memuat tahun periode dan tahun yang hanya punya sesi', async () => {
    const d = await daftarTahunAjaran();
    expect(d.find((x) => x.tahunAjaran === TA)?.jumlahSesi).toBe(2);
    expect(d.find((x) => x.tahunAjaran === `${T + 1}/${T + 2}`)?.jumlahSesi).toBe(1);
  });

  it('tahun tidak sah 400; Admin Grup 403; belum login 401', async () => {
    expect((await unduh(utama, 'semua')).status).toBe(400);
    expect((await unduh(grup, TA)).status).toBe(403);
    expect((await unduh(new Perangkat(), TA)).status).toBe(401);
  });
});
