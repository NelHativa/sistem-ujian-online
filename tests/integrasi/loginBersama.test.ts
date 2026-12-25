import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Saran #13: satu form login untuk siswa dan guru. Sistem mengenali akun dari ID dan password; admin hanya lewat form admin.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

import { POST as login } from '@/app/api/auth/login/route';
import { POST as logout } from '@/app/api/auth/logout/route';
import Beranda from '@/app/page';
import { DataUji, PASSWORD_ADMIN, PASSWORD_SISWA, Perangkat, bacaJson, permintaanJson, prisma } from './bantu';

const data = new DataUji('loginbersama');
const SANDI_GURU = 'sandi-guru-uji-77';
const PESAN_SALAH = 'ID atau password salah.';
let siswa: { id: number; nis: string; nisn: string | null };
let guru: { id: number; nomorInduk: string };
let kelasId: number;

/** Login lewat form bersama: tanpa `peran`, seperti yang dikirim halaman login. */
async function masuk(p: Perangkat, id: string, password: string) {
  data.idMasuk.add(id);
  const { captchaId, captcha } = await data.captcha();
  return bacaJson(await p.panggil(() => login(permintaanJson('/api/auth/login', 'POST', { id, password, captchaId, captcha }))));
}
const gagalTercatat = (kunci: string) => prisma.percobaanLogin.count({ where: { kunci, berhasil: false } });
const setelSandi = async (guruId: number, sandi: string) => prisma.guru.update({ where: { id: guruId }, data: { passwordHash: await bcrypt.hash(sandi, 4) } });

/** Siswa dan guru dengan ID yang sama persis (NIS = nomor induk guru), password berbeda. */
async function buatKembar() {
  const s = await data.buatSiswa(kelasId);
  const g = await data.buatGuru();
  await setelSandi(g.id, SANDI_GURU);
  await prisma.guru.update({ where: { id: g.id }, data: { nomorInduk: s.nis } });
  return { s, g, id: s.nis };
}

beforeAll(async () => {
  const sekolah = await data.buatSekolah();
  kelasId = sekolah.kelas.id;
  siswa = await data.buatSiswa(kelasId);
  guru = sekolah.guru;
  await setelSandi(guru.id, SANDI_GURU);
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('satu form untuk siswa dan guru', () => {
  it('siswa masuk dengan NISN maupun NIS ke halaman ujian', async () => {
    const hp = new Perangkat();
    expect(await masuk(hp, siswa.nisn!, PASSWORD_SISWA)).toMatchObject({ status: 200, isi: { ok: true, tujuan: '/ujian' } });
    expect(await masuk(hp, siswa.nis, PASSWORD_SISWA)).toMatchObject({ status: 200, isi: { ok: true, tujuan: '/ujian' } });
    expect([...hp.cookie.keys()]).toEqual(['sid_siswa']);
  });

  it('guru masuk dengan nomor induk ke beranda guru', async () => {
    const laptop = new Perangkat();
    expect(await masuk(laptop, guru.nomorInduk, SANDI_GURU)).toMatchObject({ status: 200, isi: { ok: true, tujuan: '/guru/beranda' } });
    expect([...laptop.cookie.keys()]).toEqual(['sid_guru']);
    const s = await prisma.sesiLogin.findUniqueOrThrow({ where: { id: laptop.cookie.get('sid_guru')! } });
    expect(s).toMatchObject({ akunTipe: 'GURU', akunId: guru.id, aktif: true });
  });

  it('guru yang wajib ganti password diarahkan ke halaman ganti password guru', async () => {
    const g = await data.buatGuru();
    await setelSandi(g.id, SANDI_GURU);
    await prisma.guru.update({ where: { id: g.id }, data: { harusGantiPassword: true } });
    expect((await masuk(new Perangkat(), g.nomorInduk, SANDI_GURU)).isi.tujuan).toBe('/ganti-password/guru');
  });

  it('ID tidak dikenal dan password salah dijawab dengan pesan yang sama', async () => {
    for (const [id, sandi] of [[`tidak-ada-${data.akhiran}`, PASSWORD_SISWA], [guru.nomorInduk, 'keliru']]) {
      expect(await masuk(new Perangkat(), id, sandi)).toMatchObject({ status: 401, isi: { pesan: PESAN_SALAH } });
    }
  });
});

describe('ID yang sama dipakai siswa dan guru', () => {
  it('password menentukan akun mana yang terbuka', async () => {
    const { id } = await buatKembar();
    expect((await masuk(new Perangkat(), id, SANDI_GURU)).isi.tujuan).toBe('/guru/beranda');
    expect((await masuk(new Perangkat(), id, PASSWORD_SISWA)).isi.tujuan).toBe('/ujian');
  });

  it('gagal dihitung di kedua akun, dan 5 kali gagal mengunci ID itu', async () => {
    const { s, g, id } = await buatKembar();
    for (let i = 0; i < 5; i++) expect((await masuk(new Perangkat(), id, 'keliru')).status).toBe(401);
    expect(await gagalTercatat(`akun:SISWA:#${s.id}`)).toBe(5);
    expect(await gagalTercatat(`akun:GURU:#${g.id}`)).toBe(5);
    const r = await masuk(new Perangkat(), id, SANDI_GURU);
    expect(r.status).toBe(429);
    expect(r.isi.pesan).toMatch(/Terlalu banyak percobaan login/);
  });

  it('siswa yang sudah tidak aktif tidak menghalangi guru dengan ID yang sama', async () => {
    const { s, id } = await buatKembar();
    await prisma.siswa.update({ where: { id: s.id }, data: { status: 'LULUS' } });
    expect((await masuk(new Perangkat(), id, SANDI_GURU)).status).toBe(200);
    expect(await masuk(new Perangkat(), id, PASSWORD_SISWA)).toMatchObject({ status: 403, isi: { pesan: 'Akun tidak aktif. Hubungi admin sekolah.' } });
  });
});

describe('akun admin', () => {
  it('ditolak di form bersama seperti ID yang tidak ada, tanpa menambah hitungan akun admin', async () => {
    const admin = await data.buatAdmin({ peran: 'UTAMA' });
    const hp = new Perangkat();
    expect(await masuk(hp, admin.username, PASSWORD_ADMIN)).toMatchObject({ status: 401, isi: { pesan: PESAN_SALAH } });
    expect(hp.cookie.size).toBe(0);
    expect(await gagalTercatat(`akun:ADMIN:#${admin.id}`)).toBe(0);
  });

  it('form admin tidak menerima akun siswa atau guru', async () => {
    const { captchaId, captcha } = await data.captcha();
    const r = await new Perangkat().panggil(() => login(permintaanJson('/x', 'POST', { peran: 'ADMIN', id: guru.nomorInduk, password: SANDI_GURU, captchaId, captcha })));
    expect(r.status).toBe(401);
    await prisma.percobaanLogin.deleteMany({ where: { kunci: `akun:ADMIN:${guru.nomorInduk.toLowerCase()}` } });
  });
});

describe('halaman utama', () => {
  const tujuan = async (p: Perangkat) => {
    try {
      await p.panggil(() => Beranda());
      return null;
    } catch (e) {
      return String((e as { digest?: string }).digest).split(';')[2];
    }
  };

  it('siswa dan guru yang masih login langsung ke halamannya, yang lain melihat form login', async () => {
    expect(await tujuan(await data.perangkatSiswa(siswa.id))).toBe('/ujian');
    expect(await tujuan(await data.perangkatGuru(guru.id))).toBe('/guru/beranda');
    expect(await tujuan(new Perangkat())).toBeNull();
    const admin = await data.buatAdmin({ peran: 'UTAMA' });
    expect(await tujuan(await data.perangkatAdmin(admin.id))).toBeNull();
  });

  it('logout siswa, guru, dan admin sama-sama kembali ke /', async () => {
    for (const peran of ['SISWA', 'GURU', 'ADMIN']) {
      const r = await bacaJson(await new Perangkat().panggil(() => logout(permintaanJson('/api/auth/logout', 'POST', { peran }))));
      expect(r.isi, peran).toEqual({ ok: true, tujuan: '/' });
    }
  });
});
