import bcrypt from 'bcryptjs';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Raka #9: akun admin per orang dan toggle password siswa. Semua data dibuat sendiri (DataUji) dan hanya id itu yang dihapus.
// Aturan "tersisa satu Admin Utama aktif" diuji lewat fungsi lib dengan `lingkupIds`, supaya akun admin asli tidak ikut terhitung
// dan tidak pernah diubah. Di route, pelaku sendiri adalah Admin Utama aktif, jadi aturan itu selalu terpenuhi.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.mock('next/navigation', async (asli) => ({ ...(await asli<typeof import('next/navigation')>()), useRouter: () => ({ refresh: () => {}, push: () => {} }) }));
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

// Fitur ganti password dimatikan di file ini tanpa menyentuh baris Pengaturan di DB bersama: akun yang wajib ganti password tetap harus bisa mengganti.
vi.mock('@/lib/settings', async (asli) => {
  const modul = await asli<typeof import('@/lib/settings')>();
  return { ...modul, getPengaturan: async () => ({ ...(await modul.getPengaturan()), gantiPasswordAktif: false }) };
});

import HalamanData from '@/app/admin/(app)/data/page';
import { PATCH as ubahAdminRoute } from '@/app/api/admin/admin/[id]/route';
import { POST as tambahAdminRoute } from '@/app/api/admin/admin/route';
import { GET as passwordSiswa } from '@/app/api/admin/siswa/password/route';
import { POST as gantiPassword } from '@/app/api/akun/password/route';
import { POST as login } from '@/app/api/auth/login/route';
import { ubahAdmin, ubahStatusAdmin } from '@/lib/akunAdmin';
import { DataUji, Perangkat, bacaJson, params, permintaanJson, prisma } from './bantu';

const data = new DataUji('akunadmin');

let grupA: { id: number };
let grupB: { id: number };
let kelasA: { id: number };
let kelasB: { id: number };
let siswaA: { id: number };
let siswaB: { id: number };
let utama: { id: number; username: string };
let utamaHp: Perangkat;
let adminGrupA: { id: number };
let adminGrupAHp: Perangkat;

const SANDI_SISWA_A = 'sandi-siswa-A-rahasia-X1';
const SANDI_SISWA_B = 'sandi-siswa-B-rahasia-X2';
const kunciPercobaan: string[] = [];
// Username yang seharusnya tidak pernah terbuat (ditolak 403); tetap dibersihkan berdasarkan username bila ternyata terbuat.
const usernameTolak = `ditolak-${data.akhiran}`;

const isiJson = async (r: Response) => (await bacaJson(r)).isi;
const j = (metode: string, body?: unknown) => permintaanJson('/x', metode, body);
const tambah = (hp: Perangkat, body: unknown) => hp.panggil(() => tambahAdminRoute(j('POST', body)));
const ubah = (hp: Perangkat, id: number, body: unknown) => hp.panggil(() => ubahAdminRoute(j('PATCH', body), params({ id: String(id) })));
const lihatSandi = (hp: Perangkat, ids: string) => hp.panggil(() => passwordSiswa(new Request(`http://uji/api/admin/siswa/password?ids=${ids}`)));

/** Semua string dan angka di pohon elemen React: persis yang dikirim ke komponen klien dan ditulis ke HTML. */
function kumpulkanTeks(simpul: unknown, hasil: string[] = [], dalam = new Set<unknown>()): string[] {
  if (typeof simpul === 'string' || typeof simpul === 'number') hasil.push(String(simpul));
  else if (Array.isArray(simpul)) simpul.forEach((s) => kumpulkanTeks(s, hasil, dalam));
  else if (simpul && typeof simpul === 'object' && !dalam.has(simpul)) {
    dalam.add(simpul);
    for (const nilai of Object.values(simpul)) kumpulkanTeks(nilai, hasil, dalam);
  }
  return hasil;
}

beforeAll(async () => {
  const sekolah = await data.buatSekolah();
  grupA = sekolah.grup;
  kelasA = sekolah.kelas;
  grupB = await prisma.grupKelas.create({ data: { nama: `Grup B ${data.akhiran}` } });
  data.grupIds.push(grupB.id);
  kelasB = await data.buatKelas(grupB.id);
  siswaA = await data.buatSiswa(kelasA.id);
  siswaB = await data.buatSiswa(kelasB.id);
  await prisma.siswa.update({ where: { id: siswaA.id }, data: { passwordTeks: SANDI_SISWA_A } });
  await prisma.siswa.update({ where: { id: siswaB.id }, data: { passwordTeks: SANDI_SISWA_B } });
  utama = await data.buatAdmin({ peran: 'UTAMA' });
  utamaHp = await data.perangkatAdmin(utama.id);
  adminGrupA = await data.buatAdmin({ peran: 'GRUP', grupIds: [grupA.id] });
  adminGrupAHp = await data.perangkatAdmin(adminGrupA.id);
});

afterAll(async () => {
  await prisma.percobaanLogin.deleteMany({ where: { kunci: { in: kunciPercobaan } } });
  const terbuat = await prisma.admin.findMany({ where: { username: usernameTolak }, select: { id: true } });
  data.adminIds.push(...terbuat.map((a) => a.id));
  await data.bersihkan();
});

describe('hak akses akun admin', () => {
  it('tanpa login 401, Admin Grup 403', async () => {
    const tanpa = new Perangkat();
    expect((await tambah(tanpa, {})).status).toBe(401);
    expect((await ubah(tanpa, utama.id, { aksi: 'NONAKTIFKAN' })).status).toBe(401);
    expect((await tambah(adminGrupAHp, { username: usernameTolak, nama: 'Tidak Boleh', peran: 'UTAMA' })).status).toBe(403);
    expect((await ubah(adminGrupAHp, utama.id, { aksi: 'RESET_PASSWORD' })).status).toBe(403);
    expect((await prisma.admin.findUnique({ where: { id: utama.id } }))?.aktif).toBe(true);
  });

  it('akun admin yang wajib ganti password 403', async () => {
    const wajib = await data.buatAdmin({ peran: 'UTAMA', harusGantiPassword: true });
    const hp = await data.perangkatAdmin(wajib.id);
    expect((await tambah(hp, { username: usernameTolak, nama: 'Wajib Ganti', peran: 'UTAMA' })).status).toBe(403);
  });
});

describe('tambah akun admin', () => {
  it('password acak muncul sekali di respons, hanya hash yang tersimpan, wajib ganti, dan tidak ada di log', async () => {
    const username = `Baru-${data.akhiran}`;
    const r = await tambah(utamaHp, { username, nama: 'Admin Baru', peran: 'GRUP', grupIds: [grupA.id, grupB.id] });
    expect(r.status).toBe(200);
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    const { id, password } = await isiJson(r);
    data.adminIds.push(id);
    expect(password.length).toBeGreaterThanOrEqual(14);
    expect(password).not.toMatch(/[0O1lIo]/);

    const baris = await prisma.admin.findUniqueOrThrow({ where: { id }, include: { grup: true } });
    expect(baris.username).toBe(username.toLowerCase());
    expect(baris.harusGantiPassword).toBe(true);
    expect(baris.aktif).toBe(true);
    expect(baris.grup.map((g) => g.grupId).sort()).toEqual([grupA.id, grupB.id].sort());
    expect(await bcrypt.compare(password, baris.passwordHash)).toBe(true);
    expect(JSON.stringify(baris)).not.toContain(password);

    const logs = await prisma.logAktivitas.findMany({ where: { aktorTipe: 'ADMIN', aktorId: String(utama.id), kode: 'MASTER_DITAMBAH' } });
    expect(logs.some((l) => (l.data as { entitas?: string } | null)?.entitas === 'admin')).toBe(true);
    expect(JSON.stringify(logs)).not.toContain(password);

    // Login mencocokkan username tanpa membedakan huruf besar/kecil, dan password acak itu sungguh bisa dipakai.
    const { captchaId, captcha } = await data.captcha();
    kunciPercobaan.push(`akun:ADMIN:#${id}`);
    const masuk = await new Perangkat().panggil(() => login(j('POST', { peran: 'ADMIN', id: username.toUpperCase(), password, captchaId, captcha })));
    expect(masuk.status).toBe(200);
  });

  it('username kembar tanpa membedakan huruf ditolak 409, pola salah 400, Admin Grup tanpa grup 400, grup tidak ada 400', async () => {
    const username = `kembar-${data.akhiran}`;
    const pertama = await tambah(utamaHp, { username, nama: 'Pertama', peran: 'UTAMA' });
    expect(pertama.status).toBe(200);
    data.adminIds.push((await isiJson(pertama)).id);
    expect((await tambah(utamaHp, { username: username.toUpperCase(), nama: 'Kedua', peran: 'UTAMA' })).status).toBe(409);
    expect((await tambah(utamaHp, { username: 'a b', nama: 'Salah', peran: 'UTAMA' })).status).toBe(400);
    expect((await tambah(utamaHp, { username: `tanpagrup-${data.akhiran}`, nama: 'Tanpa Grup', peran: 'GRUP', grupIds: [] })).status).toBe(400);
    expect((await tambah(utamaHp, { username: `grupgaib-${data.akhiran}`, nama: 'Grup Gaib', peran: 'GRUP', grupIds: [2_000_000_000] })).status).toBe(400);
    expect(await prisma.admin.count({ where: { username: { in: [`tanpagrup-${data.akhiran}`, `grupgaib-${data.akhiran}`] } } })).toBe(0);
  });

  it('Admin Utama tidak menyimpan grup walau dikirim', async () => {
    const r = await tambah(utamaHp, { username: `utamagrup-${data.akhiran}`, nama: 'Utama Grup', peran: 'UTAMA', grupIds: [grupA.id] });
    const { id } = await isiJson(r);
    data.adminIds.push(id);
    expect(await prisma.adminGrup.count({ where: { adminId: id } })).toBe(0);
  });
});

describe('alur lengkap akun baru', () => {
  it('password sekali tampil -> login -> API admin 403 sampai ganti password (fitur ganti password mati) -> API admin berhasil', async () => {
    const username = `alur-${data.akhiran}`;
    const { id, password } = await isiJson(await tambah(utamaHp, { username, nama: 'Alur Lengkap', peran: 'GRUP', grupIds: [grupA.id] }));
    data.adminIds.push(id);
    kunciPercobaan.push(`akun:ADMIN:#${id}`);

    const hp = new Perangkat();
    const { captchaId, captcha } = await data.captcha();
    const masuk = await hp.panggil(() => login(j('POST', { peran: 'ADMIN', id: username, password, captchaId, captcha })));
    const hasilMasuk = await bacaJson(masuk);
    expect(hasilMasuk.status).toBe(200);
    expect(hasilMasuk.isi.tujuan).toBe('/ganti-password/admin');
    expect((await lihatSandi(hp, String(siswaA.id))).status).toBe(403);

    const baru = `${password}-baru-ganti`;
    const ganti = await hp.panggil(() => gantiPassword(j('POST', { peran: 'ADMIN', passwordLama: password, passwordBaru: baru })));
    expect(ganti.status).toBe(200);
    expect((await prisma.admin.findUniqueOrThrow({ where: { id } })).harusGantiPassword).toBe(false);
    expect((await lihatSandi(hp, String(siswaA.id))).status).toBe(200);
  });
});

describe('ubah, nonaktifkan, aktifkan, dan reset', () => {
  it('ubah nama, peran, dan grup langsung berlaku', async () => {
    const target = await data.buatAdmin({ peran: 'GRUP', grupIds: [grupA.id] });
    const r = await ubah(utamaHp, target.id, { aksi: 'UBAH', nama: 'Nama Baru', peran: 'GRUP', grupIds: [grupB.id] });
    expect(r.status).toBe(200);
    const baris = await prisma.admin.findUniqueOrThrow({ where: { id: target.id }, include: { grup: true } });
    expect(baris.nama).toBe('Nama Baru');
    expect(baris.grup.map((g) => g.grupId)).toEqual([grupB.id]);
    expect((await ubah(utamaHp, target.id, { aksi: 'UBAH', nama: 'Nama Baru', peran: 'UTAMA' })).status).toBe(200);
    expect(await prisma.adminGrup.count({ where: { adminId: target.id } })).toBe(0);
    expect((await ubah(utamaHp, target.id, { aksi: 'UBAH', nama: 'Nama Baru', peran: 'GRUP', grupIds: [] })).status).toBe(400);
    expect((await ubah(utamaHp, 2_000_000_000, { aksi: 'UBAH', nama: 'Hantu', peran: 'UTAMA' })).status).toBe(404);
    expect((await ubah(utamaHp, target.id, { aksi: 'HAPUS' })).status).toBe(400);
  });

  it('nonaktifkan mengakhiri sesi login dan akun tidak lagi dikenali; aktifkan memulihkan akun', async () => {
    const target = await data.buatAdmin({ peran: 'GRUP', grupIds: [grupA.id] });
    const hp = await data.perangkatAdmin(target.id);
    expect((await hp.panggil(() => passwordSiswa(new Request(`http://uji/api/admin/siswa/password?ids=${siswaA.id}`)))).status).toBe(200);

    expect((await ubah(utamaHp, target.id, { aksi: 'NONAKTIFKAN' })).status).toBe(200);
    expect(await prisma.sesiLogin.count({ where: { akunTipe: 'ADMIN', akunId: target.id, aktif: true } })).toBe(0);
    expect((await hp.panggil(() => passwordSiswa(new Request(`http://uji/api/admin/siswa/password?ids=${siswaA.id}`)))).status).toBe(401);
    expect((await ubah(utamaHp, target.id, { aksi: 'NONAKTIFKAN' })).status).toBe(409);

    expect((await ubah(utamaHp, target.id, { aksi: 'AKTIFKAN' })).status).toBe(200);
    expect((await prisma.admin.findUniqueOrThrow({ where: { id: target.id } })).aktif).toBe(true);
  });

  it('reset password: password baru sekali, wajib ganti, sesi diakhiri, tidak ada di log', async () => {
    const target = await data.buatAdmin({ peran: 'GRUP', grupIds: [grupA.id] });
    await data.perangkatAdmin(target.id);
    const lama = (await prisma.admin.findUniqueOrThrow({ where: { id: target.id } })).passwordHash;
    const r = await ubah(utamaHp, target.id, { aksi: 'RESET_PASSWORD' });
    expect(r.status).toBe(200);
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    const { password } = await isiJson(r);
    expect(password.length).toBeGreaterThanOrEqual(14);

    const baris = await prisma.admin.findUniqueOrThrow({ where: { id: target.id } });
    expect(baris.passwordHash).not.toBe(lama);
    expect(baris.harusGantiPassword).toBe(true);
    expect(await bcrypt.compare(password, baris.passwordHash)).toBe(true);
    expect(await prisma.sesiLogin.count({ where: { akunTipe: 'ADMIN', akunId: target.id, aktif: true } })).toBe(0);

    const logs = await prisma.logAktivitas.findMany({ where: { aktorTipe: 'ADMIN', aktorId: String(utama.id), kode: 'PASSWORD_DIRESET' } });
    expect(logs.length).toBeGreaterThan(0);
    expect(JSON.stringify(logs)).not.toContain(password);
  });

  it('akun sendiri: tidak bisa dinonaktifkan, direset, atau diturunkan perannya', async () => {
    expect((await ubah(utamaHp, utama.id, { aksi: 'NONAKTIFKAN' })).status).toBe(409);
    expect((await ubah(utamaHp, utama.id, { aksi: 'RESET_PASSWORD' })).status).toBe(409);
    expect((await ubah(utamaHp, utama.id, { aksi: 'UBAH', nama: 'Admin Uji', peran: 'GRUP', grupIds: [grupA.id] })).status).toBe(409);
    const baris = await prisma.admin.findUniqueOrThrow({ where: { id: utama.id } });
    expect(baris.aktif).toBe(true);
    expect(baris.peran).toBe('UTAMA');
    expect(baris.harusGantiPassword).toBe(false);
    // Mengubah nama sendiri tanpa mengubah peran boleh.
    expect((await ubah(utamaHp, utama.id, { aksi: 'UBAH', nama: 'Nama Sendiri', peran: 'UTAMA' })).status).toBe(200);
  });
});

describe('Admin Utama terakhir (hanya akun uji, dibatasi lingkupIds)', () => {
  const buatDua = async () => {
    const p = await data.buatAdmin({ peran: 'UTAMA' });
    const q = await data.buatAdmin({ peran: 'UTAMA' });
    return { p, q, lingkupIds: [p.id, q.id] };
  };
  const aktifDalam = (ids: number[]) => prisma.admin.count({ where: { id: { in: ids }, peran: 'UTAMA', aktif: true } });
  const galat = (e: unknown) => (e as { status?: number }).status;

  it('menonaktifkan Admin Utama terakhir ditolak 409, dan Utama kedua boleh', async () => {
    const { p, q, lingkupIds } = await buatDua();
    await ubahStatusAdmin(q.id, p.id, false, { lingkupIds });
    await expect(ubahStatusAdmin(p.id, q.id, false, { lingkupIds })).rejects.toMatchObject({ status: 409 });
    expect(await aktifDalam(lingkupIds)).toBe(1);
  });

  it('menurunkan peran Admin Utama terakhir ditolak 409', async () => {
    const { p, q, lingkupIds } = await buatDua();
    await ubahAdmin(q.id, p.id, { nama: 'Turun', peran: 'GRUP', grupIds: [grupA.id] }, { lingkupIds });
    await expect(ubahAdmin(p.id, q.id, { nama: 'Turun', peran: 'GRUP', grupIds: [grupA.id] }, { lingkupIds })).rejects.toMatchObject({ status: 409 });
    expect(await aktifDalam(lingkupIds)).toBe(1);
  });

  it('akun Utama yang sudah nonaktif boleh diturunkan tanpa menghitung sebagai pengurangan', async () => {
    const { p, q, lingkupIds } = await buatDua();
    await ubahStatusAdmin(q.id, p.id, false, { lingkupIds });
    await ubahAdmin(q.id, p.id, { nama: 'Nonaktif Turun', peran: 'GRUP', grupIds: [grupA.id] }, { lingkupIds });
    expect(await aktifDalam(lingkupIds)).toBe(1);
  });

  it('dua permintaan bersamaan yang saling menonaktifkan: tepat satu berhasil, satu Utama tersisa', async () => {
    for (let putaran = 0; putaran < 8; putaran++) {
      const { p, q, lingkupIds } = await buatDua();
      const hasil = await Promise.allSettled([ubahStatusAdmin(q.id, p.id, false, { lingkupIds }), ubahStatusAdmin(p.id, q.id, false, { lingkupIds })]);
      expect(hasil.filter((h) => h.status === 'fulfilled')).toHaveLength(1);
      const ditolak = hasil.find((h) => h.status === 'rejected') as PromiseRejectedResult;
      expect(galat(ditolak.reason)).toBe(409);
      expect(await aktifDalam(lingkupIds)).toBe(1);
    }
  });

  it('nonaktifkan dan turunkan peran bersamaan: tepat satu berhasil, satu Utama tersisa', async () => {
    for (let putaran = 0; putaran < 8; putaran++) {
      const { p, q, lingkupIds } = await buatDua();
      const hasil = await Promise.allSettled([
        ubahStatusAdmin(q.id, p.id, false, { lingkupIds }),
        ubahAdmin(p.id, q.id, { nama: 'Turun', peran: 'GRUP', grupIds: [grupA.id] }, { lingkupIds }),
      ]);
      expect(hasil.filter((h) => h.status === 'fulfilled')).toHaveLength(1);
      expect(await aktifDalam(lingkupIds)).toBe(1);
    }
  });
});

describe('GET /api/admin/siswa/password', () => {
  it('tanpa login 401', async () => {
    expect((await lihatSandi(new Perangkat(), String(siswaA.id))).status).toBe(401);
  });

  it('Admin Grup hanya melihat siswa di grupnya; id di luar cakupan diabaikan; no-store', async () => {
    const r = await lihatSandi(adminGrupAHp, `${siswaA.id},${siswaB.id}`);
    expect(r.status).toBe(200);
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    expect((await isiJson(r)).password).toEqual({ [siswaA.id]: SANDI_SISWA_A });
  });

  it('Admin Utama melihat semua, dan password yang belum tercatat bernilai null', async () => {
    const kosong = await data.buatSiswa(kelasA.id);
    const { password } = await isiJson(await lihatSandi(utamaHp, `${siswaA.id},${siswaB.id},${kosong.id}`));
    expect(password).toEqual({ [siswaA.id]: SANDI_SISWA_A, [siswaB.id]: SANDI_SISWA_B, [kosong.id]: null });
  });

  it('batas 50 id dan id tidak sah ditolak 400', async () => {
    const ok = Array.from({ length: 50 }, (_, i) => siswaA.id + i).join(',');
    const lebih = Array.from({ length: 51 }, (_, i) => siswaA.id + i).join(',');
    expect((await lihatSandi(utamaHp, ok)).status).toBe(200);
    expect((await lihatSandi(utamaHp, lebih)).status).toBe(400);
    for (const buruk of ['', 'abc', '1,x', '0', '-1', '1.5', '2147483648']) expect((await lihatSandi(utamaHp, buruk)).status).toBe(400);
  });
});

describe('password siswa tidak ada di halaman Data master', () => {
  const halaman = (hp: Perangkat, sp: Record<string, string>) => hp.panggil(() => HalamanData({ searchParams: Promise.resolve(sp) }));

  it('tab siswa: tidak ada password (props, teks, maupun HTML), "belum tercatat" tetap tampil', async () => {
    const hashSiswa = (await prisma.siswa.findUniqueOrThrow({ where: { id: siswaA.id } })).passwordHash;
    for (const hp of [utamaHp, adminGrupAHp]) {
      const elemen = await halaman(hp, { tab: 'siswa', kelas: String(kelasA.id) });
      const teks = kumpulkanTeks(elemen).join('\n');
      const html = renderToStaticMarkup(elemen);
      for (const rahasia of [SANDI_SISWA_A, SANDI_SISWA_B, hashSiswa]) {
        expect(teks).not.toContain(rahasia);
        expect(html).not.toContain(rahasia);
      }
      expect(html).toContain('••••••••');
      expect(html).toContain('Tampilkan password');
      expect(html).toContain('belum tercatat');
      expect(html).toContain(`NIS-${data.akhiran}`);
    }
  });

  it('tab admin hanya untuk Admin Utama dan tidak memuat hash password', async () => {
    const hashUtama = (await prisma.admin.findUniqueOrThrow({ where: { id: utama.id } })).passwordHash;
    const elemen = await halaman(utamaHp, { tab: 'admin' });
    const html = renderToStaticMarkup(elemen);
    expect(html).toContain(utama.username);
    expect(html).toContain('Tambah admin');
    expect(kumpulkanTeks(elemen).join('\n')).not.toContain(hashUtama);
    expect(html).not.toContain(hashUtama);

    const grup = renderToStaticMarkup(await halaman(adminGrupAHp, { tab: 'admin' }));
    expect(grup).not.toContain(utama.username);
    expect(grup).not.toContain('Tambah admin');
  });
});
