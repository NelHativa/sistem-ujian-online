import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Jo #10: login siswa sungguhan lewat route login (captcha dari tabel Captcha, batas percobaan, satu sesi aktif),
// lalu ikatan token ujian ke sesi login (token harus dimasukkan lagi setelah login ulang).
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

import { POST as login } from '@/app/api/auth/login/route';
import { POST as logout } from '@/app/api/auth/logout/route';
import { GET as stateUjian } from '@/app/api/ujian/[sesiId]/route';
import { POST as kirimToken } from '@/app/api/ujian/[sesiId]/token/route';
import { DataUji, PASSWORD_SISWA, Perangkat, SOAL_CAMPURAN, bacaJson, menitDariSekarang, params, permintaanJson, prisma } from './bantu';

const data = new DataUji('login');
let siswa: { id: number; nis: string; nisn: string | null };
let sesi: { id: number; token: string };

/** Login siswa lewat route dengan captcha baru (jawaban dibaca dari tabel Captcha). */
async function loginSiswa(p: Perangkat, id: string, password = PASSWORD_SISWA, captchaSalah = false) {
  data.idMasuk.add(id);
  const c = await data.captcha();
  const body = { peran: 'SISWA', id, password, captchaId: c.captchaId, captcha: captchaSalah ? 'SALAH' : c.captcha.toLowerCase() };
  return bacaJson(await p.panggil(() => login(permintaanJson('/api/auth/login', 'POST', body))));
}

const langkah = async (p: Perangkat) => (await bacaJson(await p.panggil(() => stateUjian(permintaanJson(`/api/ujian/${sesi.id}`, 'GET'), params({ sesiId: String(sesi.id) }))))).isi;

const masukkanToken = async (p: Perangkat, token: string) =>
  bacaJson(await p.panggil(() => kirimToken(permintaanJson(`/api/ujian/${sesi.id}/token`, 'POST', { token }), params({ sesiId: String(sesi.id) }))));

beforeAll(async () => {
  const sekolah = await data.buatSekolah();
  const { paket } = await data.buatPaket(sekolah, SOAL_CAMPURAN);
  siswa = await data.buatSiswa(sekolah.kelas.id);
  sesi = await data.buatSesi(sekolah.kelas.id, { paketId: paket.id, mulai: menitDariSekarang(-5), selesai: menitDariSekarang(60) });
  await data.buatPeserta(sesi.id, siswa.id);
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('login siswa lewat route', () => {
  const hp1 = new Perangkat();
  const hp2 = new Perangkat();

  it('captcha salah ditolak 401 tanpa membuat sesi login', async () => {
    const r = await loginSiswa(hp1, siswa.nis, PASSWORD_SISWA, true);
    expect(r.status).toBe(401);
    expect(r.isi.pesan).toMatch(/Captcha salah/);
    expect(await prisma.sesiLogin.count({ where: { akunTipe: 'SISWA', akunId: siswa.id } })).toBe(0);
  });

  it('password salah ditolak 401 dan dicatat sebagai percobaan gagal per akun', async () => {
    const r = await loginSiswa(hp1, siswa.nis, 'password-keliru');
    expect(r.status).toBe(401);
    expect(r.isi.pesan).toBe('ID atau password salah.');
    const gagal = await prisma.percobaanLogin.count({ where: { kunci: `akun:SISWA:#${siswa.id}`, berhasil: false } });
    expect(gagal).toBe(1);
    expect(hp1.cookie.has('sid_siswa')).toBe(false);
  });

  it('login benar (NISN) berhasil, memasang cookie sid_siswa yang menunjuk ke SesiLogin aktif', async () => {
    const r = await loginSiswa(hp1, siswa.nisn!);
    expect(r.status).toBe(200);
    expect(r.isi).toEqual({ ok: true, tujuan: '/ujian' });
    const sid = hp1.cookie.get('sid_siswa');
    expect(sid).toBeTruthy();
    const s = await prisma.sesiLogin.findUniqueOrThrow({ where: { id: sid! } });
    expect(s).toMatchObject({ akunTipe: 'SISWA', akunId: siswa.id, aktif: true });
    expect(await prisma.logAktivitas.count({ where: { kode: 'LOGIN_BERHASIL', aktorTipe: 'SISWA', aktorId: String(siswa.id) } })).toBe(1);
  });

  it('AUTH-06: login kedua dari perangkat lain ditolak 409 selama sesi pertama masih aktif', async () => {
    const r = await loginSiswa(hp2, siswa.nis);
    expect(r.status).toBe(409);
    expect(r.isi.pesan).toMatch(/aktif di perangkat lain/);
    expect(hp2.cookie.has('sid_siswa')).toBe(false);
    expect(await prisma.sesiLogin.count({ where: { akunTipe: 'SISWA', akunId: siswa.id, aktif: true } })).toBe(1);
    expect(await prisma.logAktivitas.count({ where: { kode: 'LOGIN_DITOLAK_SESI_AKTIF', aktorId: String(siswa.id) } })).toBe(1);
  });

  it('login ulang dari perangkat yang sama memakai sesi yang sudah ada', async () => {
    const sidLama = hp1.cookie.get('sid_siswa');
    const r = await loginSiswa(hp1, siswa.nis);
    expect(r.status).toBe(200);
    expect(hp1.cookie.get('sid_siswa')).toBe(sidLama);
    expect(await prisma.sesiLogin.count({ where: { akunTipe: 'SISWA', akunId: siswa.id } })).toBe(1);
  });

  it('token terikat sesi login: setelah logout dan login ulang, token harus dimasukkan lagi', async () => {
    expect((await langkah(hp1)).langkah).toBe('TOKEN');
    const tok = await masukkanToken(hp1, sesi.token);
    expect(tok.status).toBe(200);
    expect((await langkah(hp1)).langkah).toBe('KONFIRMASI');
    const sidLama = hp1.cookie.get('sid_siswa')!;
    expect((await prisma.pesertaSesi.findFirstOrThrow({ where: { sesiId: sesi.id, siswaId: siswa.id } })).tokenLoginId).toBe(sidLama);

    // Logout menonaktifkan sesi lama secara sah, sehingga perangkat lain boleh login.
    const keluar = await hp1.panggil(() => logout(permintaanJson('/api/auth/logout', 'POST', { peran: 'SISWA' })));
    expect(keluar.status).toBe(200);
    expect(hp1.cookie.has('sid_siswa')).toBe(false);
    expect((await prisma.sesiLogin.findUniqueOrThrow({ where: { id: sidLama } })).aktif).toBe(false);

    const r = await loginSiswa(hp2, siswa.nis);
    expect(r.status).toBe(200);
    expect(hp2.cookie.get('sid_siswa')).not.toBe(sidLama);
    expect((await langkah(hp2)).langkah).toBe('TOKEN');
    expect((await masukkanToken(hp2, sesi.token)).status).toBe(200);
    expect((await langkah(hp2)).langkah).toBe('KONFIRMASI');
  });

  it('cookie sesi lama yang sudah logout tidak lagi diterima (401 LOGIN)', async () => {
    const lama = (await prisma.sesiLogin.findFirstOrThrow({ where: { akunTipe: 'SISWA', akunId: siswa.id, aktif: false } })).id;
    const r = await new Perangkat({ sid_siswa: lama }).panggil(() => stateUjian(permintaanJson(`/api/ujian/${sesi.id}`, 'GET'), params({ sesiId: String(sesi.id) })));
    expect(r.status).toBe(401);
    expect((await r.json()).kode).toBe('LOGIN');
  });
});
