import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// P3-03: akun staf yang wajib ganti password tidak boleh membuka gambar, tetapi identitas lain di browser yang sama (siswa yang sedang ujian,
// admin sah) tetap dinilai sendiri-sendiri.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

import { awalanPengunggah, bolehLihatGambar } from '@/lib/aksesGambar';
import { DataUji, Perangkat, SOAL_CAMPURAN, menitDariSekarang, prisma } from './bantu';

const data = new DataUji('aksesgambar');
let guruId: number;
let namaGambar: string;
let cookieGuru: string;
let cookieAdminWajib: string;
let cookieSiswa: string;
let cookieGuruSah: string;

const bisa = (cookie: Record<string, string>, nama = namaGambar) => new Perangkat(cookie).panggil(() => bolehLihatGambar(nama));

beforeAll(async () => {
  const sekolah = await data.buatSekolah();
  guruId = sekolah.guru.id;
  const { paket, soal } = await data.buatPaket(sekolah, SOAL_CAMPURAN);
  namaGambar = `uji-${data.akhiran}.png`;
  await prisma.soal.update({ where: { id: soal[0].id }, data: { gambar: [namaGambar] } });
  const siswa = await data.buatSiswa(sekolah.kelas.id);
  const sesi = await data.buatSesi(sekolah.kelas.id, { paketId: paket.id, mulai: menitDariSekarang(-10), selesai: menitDariSekarang(60) });
  cookieSiswa = await data.buatSesiLogin(siswa.id, 'SISWA');
  await data.buatPeserta(sesi.id, siswa.id, { tokenLoginId: cookieSiswa, jamMasuk: menitDariSekarang(-5) });
  cookieGuruSah = await data.buatSesiLogin(guruId, 'GURU');
  const guruWajib = await data.buatGuru();
  await prisma.guru.update({ where: { id: guruWajib.id }, data: { harusGantiPassword: true } });
  cookieGuru = await data.buatSesiLogin(guruWajib.id, 'GURU');
  // Guru wajib ganti password yang justru pemilik paket lain.
  const { paket: paketMilik } = await data.buatPaket({ mapel: sekolah.mapel, guru: guruWajib }, SOAL_CAMPURAN);
  const soalMilik = await prisma.soal.findFirstOrThrow({ where: { paketId: paketMilik.id } });
  await prisma.soal.update({ where: { id: soalMilik.id }, data: { gambar: [`milik-${data.akhiran}.png`] } });
  const adminWajib = await data.buatAdmin({ peran: 'UTAMA', harusGantiPassword: true });
  cookieAdminWajib = await data.buatSesiLogin(adminWajib.id, 'ADMIN');
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('bolehLihatGambar dan akun wajib ganti password (P3-03)', () => {
  it('guru pemilik yang sah boleh', async () => {
    expect(await bisa({ sid_guru: cookieGuruSah })).toBe(true);
  });

  it('guru pemilik paket yang wajib ganti password ditolak', async () => {
    expect(await bisa({ sid_guru: cookieGuru }, `milik-${data.akhiran}.png`)).toBe(false);
  });

  it('pengunggah yang wajib ganti password juga ditolak', async () => {
    const wajib = await prisma.sesiLogin.findUniqueOrThrow({ where: { id: cookieGuru } });
    expect(await bisa({ sid_guru: cookieGuru }, `${awalanPengunggah(wajib.akunId)}baru.png`)).toBe(false);
  });

  it('pengunggah yang sah boleh melihat gambar yang belum tersimpan di soal', async () => {
    expect(await bisa({ sid_guru: cookieGuruSah }, `${awalanPengunggah(guruId)}baru.png`)).toBe(true);
  });

  it('admin wajib ganti password ditolak', async () => {
    expect(await bisa({ sid_admin: cookieAdminWajib })).toBe(false);
  });

  it('siswa yang sedang mengerjakan tetap boleh walau browsernya menyimpan cookie guru wajib ganti password', async () => {
    expect(await bisa({ sid_siswa: cookieSiswa })).toBe(true);
    expect(await bisa({ sid_siswa: cookieSiswa, sid_guru: cookieGuru })).toBe(true);
    expect(await bisa({ sid_siswa: cookieSiswa, sid_guru: cookieGuru, sid_admin: cookieAdminWajib })).toBe(true);
  });

  it('guru pemilik yang sah tetap boleh walau ada cookie admin wajib ganti password', async () => {
    expect(await bisa({ sid_guru: cookieGuruSah, sid_admin: cookieAdminWajib })).toBe(true);
  });

  it('tanpa login ditolak', async () => {
    expect(await bisa({})).toBe(false);
  });
});
