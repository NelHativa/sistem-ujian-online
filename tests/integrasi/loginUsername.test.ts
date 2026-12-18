import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Username admin dibandingkan sebagai kesamaan (lower(a) = lower(b)), bukan pola ILIKE: %, _, dan \ tidak boleh berfungsi sebagai wildcard,
// dan input aneh (NUL, sangat panjang) harus menjadi "akun tidak ditemukan" lewat captcha, batas percobaan, dan bcrypt tiruan, bukan galat 500.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

import { POST as login } from '@/app/api/auth/login/route';
import { idMasukAman } from '@/lib/usernameAdmin';
import { DataUji, Perangkat, bacaJson, permintaanJson, prisma } from './bantu';

const data = new DataUji('loginusername');
const sandi = 'sandi-uji-login-9';
const kunci: string[] = [];
let a: { id: number; username: string };
let b: { id: number; username: string };
let lama: { id: number; username: string };

const coba = async (id: unknown, password = sandi) => {
  if (typeof id === 'string') catatId(id);
  const { captchaId, captcha } = await data.captcha();
  const r = await new Perangkat().panggil(() => login(permintaanJson('/x', 'POST', { peran: 'ADMIN', id, password, captchaId, captcha })));
  return (await bacaJson(r)).status;
};
/** Id yang dicoba dicatat untuk pembersihan: log LOGIN_GAGAL anonim lewat `idMasuk`, hitungan percobaan lewat kunci akun tak dikenal. */
function catatId(mentah: string, peran = 'ADMIN') {
  const aman = idMasukAman(mentah.trim());
  data.idMasuk.add(aman);
  kunci.push(`akun:${peran}:${aman.toLowerCase()}`);
}
const percobaan = (id: number) => prisma.percobaanLogin.count({ where: { kunci: `akun:ADMIN:#${id}` } });

async function buatAdmin(username: string) {
  const admin = await prisma.admin.create({ data: { username, nama: 'Uji Username', peran: 'UTAMA', passwordHash: await bcrypt.hash(sandi, 4) } });
  data.adminIds.push(admin.id);
  kunci.push(`akun:ADMIN:#${admin.id}`);
  return admin;
}

beforeAll(async () => {
  const x = data.akhiran;
  a = await buatAdmin(`a.b-${x}`);
  b = await buatAdmin(`a_b-${x}`);
  lama = await buatAdmin(`Lama-${x}`);
});

afterAll(async () => {
  await prisma.percobaanLogin.deleteMany({ where: { kunci: { in: kunci } } });
  await data.bersihkan();
});

describe('login admin: username bukan pola', () => {
  it('%, _, dan \\ tidak berfungsi sebagai wildcard (401) dan tidak menambah hitungan akun asli', async () => {
    const x = data.akhiran;
    const sebelum = [await percobaan(a.id), await percobaan(b.id), await percobaan(lama.id)];
    for (const id of [`a.b-${x.slice(0, -1)}%`, `%${x}`, `a_b-${x.slice(0, -1)}_`, `_.b-${x}`, `a.b-${x}\\`, `\\`, '%', '_', `lama-${x.slice(0, -1)}%`]) {
      expect(await coba(id), id).toBe(401);
    }
    expect([await percobaan(a.id), await percobaan(b.id), await percobaan(lama.id)]).toEqual(sebelum);
  });

  it('a.b dan a_b hidup berdampingan dan masing-masing bisa login', async () => {
    expect(await coba(a.username)).toBe(200);
    expect(await coba(b.username)).toBe(200);
  });

  it('akun lama berhuruf besar bisa login dengan huruf persis maupun huruf kecil', async () => {
    expect(await coba(lama.username)).toBe(200);
    expect(await coba(lama.username.toLowerCase())).toBe(200);
  });

  it('dua akun yang hanya beda huruf tidak tertukar: persis menang, bukan persis dianggap tidak ditemukan', async () => {
    const x = data.akhiran;
    const huruf = await buatAdmin(`Kembar-${x}`);
    const kecil = await buatAdmin(`kembar-${x}`);
    expect(await coba(`Kembar-${x}`)).toBe(200);
    expect(await coba(`kembar-${x}`)).toBe(200);
    const [masukBesar, masukKecil] = await Promise.all([percobaan(huruf.id), percobaan(kecil.id)]);
    expect(masukBesar).toBe(1);
    expect(masukKecil).toBe(1);
    expect(await coba(`KEMBAR-${x}`)).toBe(401);
  });

  it('input aneh menjadi 401, bukan 500', async () => {
    for (const id of ['a\0b', 'admin\0', 'x'.repeat(5000), '\u0000', 'é'.repeat(300)]) expect(await coba(id), JSON.stringify(id).slice(0, 20)).toBe(401);
    expect(await coba(`a.b-${data.akhiran}`, 'p\0w')).toBe(401);
  });

  it('peran siswa dan guru juga aman terhadap input aneh', async () => {
    for (const peran of ['SISWA', 'GURU']) {
      for (const id of ['a\0b', 'x'.repeat(5000), '%', '\\']) {
        catatId(id, peran);
        const { captchaId, captcha } = await data.captcha();
        const r = await new Perangkat().panggil(() => login(permintaanJson('/x', 'POST', { peran, id, password: sandi, captchaId, captcha })));
        expect((await bacaJson(r)).status, `${peran} ${JSON.stringify(id).slice(0, 12)}`).toBe(401);
      }
    }
  });

  it('captcha dengan id aneh ditolak 401, bukan 500', async () => {
    const r = await new Perangkat().panggil(() => login(permintaanJson('/x', 'POST', { peran: 'ADMIN', id: 'x', password: sandi, captchaId: 'a\0b', captcha: 'ABCDE' })));
    expect((await bacaJson(r)).status).toBe(401);
  });
});
