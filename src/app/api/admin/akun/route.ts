import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { aksesAdmin } from '@/lib/adminApi';
import { kelasIdsAdmin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/guruApi';
import { catatLog, konteksDari } from '@/lib/log';
import { validasiPasswordBaru } from '@/lib/password';

type Akses = Awaited<ReturnType<typeof aksesAdmin>>;
type Hasil = { nama: string; kolom: string[] };

const JENIS_NOMOR = ['NUPTK', 'NRG', 'NPK', 'INTERNAL'];

function periksaTeks(nilai: unknown, label: string, maks: number): string {
  const teks = String(nilai ?? '').trim();
  if (!teks) throw new GalatApi(400, `${label} wajib diisi.`);
  if (teks.length > maks) throw new GalatApi(400, `${label} maksimal ${maks} karakter.`);
  return teks;
}

function periksaTeksTanpaSpasi(nilai: unknown, label: string, maks: number): string {
  const teks = periksaTeks(nilai, label, maks);
  if (/\s/.test(teks)) throw new GalatApi(400, `${label} tidak boleh mengandung spasi.`);
  return teks;
}

/** NISN boleh kosong (login memakai NIS), tetapi bila diisi harus tepat 10 digit. */
function periksaNisn(nilai: unknown): string | null {
  const teks = String(nilai ?? '').trim();
  if (!teks) return null;
  if (!/^\d{10}$/.test(teks)) throw new GalatApi(400, 'NISN harus tepat 10 digit angka.');
  return teks;
}

function periksaTglLahir(nilai: unknown): string {
  const teks = String(nilai ?? '');
  const [tahun, bulan, hari] = [Number(teks.slice(0, 4)), Number(teks.slice(4, 6)), Number(teks.slice(6, 8))];
  const tgl = new Date(Date.UTC(tahun, bulan - 1, hari));
  const valid = /^\d{8}$/.test(teks) && tgl.getUTCFullYear() === tahun && tgl.getUTCMonth() === bulan - 1 && tgl.getUTCDate() === hari;
  if (!valid) throw new GalatApi(400, 'Tanggal lahir harus berformat YYYYMMDD.');
  return teks;
}

function periksaJenisKelamin(nilai: unknown): string {
  const jk = String(nilai ?? '');
  if (jk !== 'L' && jk !== 'P') throw new GalatApi(400, 'Jenis kelamin harus L atau P.');
  return jk;
}

function periksaNoUrut(nilai: unknown): number {
  const urut = Number(nilai);
  if (!Number.isInteger(urut) || urut < 1 || urut > 999) throw new GalatApi(400, 'No. urut harus bilangan bulat 1 sampai 999.');
  return urut;
}

function periksaJenisNomor(nilai: unknown): string {
  const jenis = String(nilai ?? '');
  if (!JENIS_NOMOR.includes(jenis)) throw new GalatApi(400, 'Jenis nomor tidak valid.');
  return jenis;
}

/** Password kosong berarti tidak diubah. Hanya nilai yang lolos validasi yang diteruskan. */
function periksaPasswordBaru(nilai: unknown): string | null {
  if (typeof nilai !== 'string' || nilai === '') return null;
  const galat = validasiPasswordBaru(nilai);
  if (galat) throw new GalatApi(400, galat);
  return nilai;
}

/** Hash dan teks password selalu disimpan berpasangan. */
async function kolomPassword(passwordBaru: string | null) {
  if (passwordBaru === null) return {};
  return { passwordHash: await bcrypt.hash(passwordBaru, 10), passwordTeks: passwordBaru };
}

function kolomBerubah(baru: Record<string, unknown>, lama: Record<string, unknown>): string[] {
  return Object.keys(baru).filter((kolom) => baru[kolom] !== lama[kolom]);
}

async function ubahSiswa(a: Akses, id: number, data: Record<string, unknown>, passwordBaru: string | null): Promise<Hasil> {
  const siswa = await prisma.siswa.findUnique({ where: { id } });
  if (!siswa) throw new GalatApi(404, 'Siswa tidak ditemukan.');
  const kelasAdmin = await kelasIdsAdmin(a.grupIds);
  if (!kelasAdmin.includes(siswa.kelasId)) throw new GalatApi(403, 'Siswa ini di luar grup Anda.');
  const kelasId = Number(data.kelasId);
  if (!Number.isInteger(kelasId)) throw new GalatApi(400, 'Kelas tidak valid.');
  if (!kelasAdmin.includes(kelasId)) throw new GalatApi(403, 'Kelas tujuan di luar grup Anda.');

  const nis = periksaTeksTanpaSpasi(data.nis, 'NIS', 20);
  const nisn = periksaNisn(data.nisn);
  const baru = {
    nis,
    nisn,
    nama: periksaTeks(data.nama, 'Nama', 100),
    tglLahir: periksaTglLahir(data.tglLahir),
    jk: periksaJenisKelamin(data.jk),
    noUrut: periksaNoUrut(data.noUrut),
    kelasId,
  };
  // NIS dan NISN sama-sama dipakai login (OR), jadi keduanya tidak boleh sama dengan milik siswa lain.
  const nilaiLogin = [nis, nisn].filter((nilai): nilai is string => nilai !== null);
  const bentrok = await prisma.siswa.findFirst({
    where: { id: { not: id }, OR: nilaiLogin.flatMap((nilai) => [{ nis: nilai }, { nisn: nilai }]) },
    select: { id: true },
  });
  if (bentrok) throw new GalatApi(409, 'NIS atau NISN sudah dipakai siswa lain.');

  const kolom = kolomBerubah(baru, siswa);
  await prisma.siswa.update({ where: { id }, data: { ...baru, ...(await kolomPassword(passwordBaru)) } });
  return { nama: baru.nama, kolom };
}

async function ubahGuru(a: Akses, id: number, data: Record<string, unknown>, passwordBaru: string | null): Promise<Hasil> {
  if (a.admin.peran !== 'UTAMA') throw new GalatApi(403, 'Hanya Admin Utama yang dapat mengubah akun guru.');
  const guru = await prisma.guru.findUnique({ where: { id } });
  if (!guru) throw new GalatApi(404, 'Guru tidak ditemukan.');

  const nomorInduk = periksaTeksTanpaSpasi(data.nomorInduk, 'Nomor induk', 30);
  const baru = {
    nama: periksaTeks(data.nama, 'Nama', 100),
    nomorInduk,
    jenisNomor: periksaJenisNomor(data.jenisNomor),
    tglLahir: periksaTglLahir(data.tglLahir),
  };
  const bentrok = await prisma.guru.findFirst({ where: { id: { not: id }, nomorInduk }, select: { id: true } });
  if (bentrok) throw new GalatApi(409, 'Nomor induk sudah dipakai guru lain.');

  const kolom = kolomBerubah(baru, guru);
  await prisma.guru.update({ where: { id }, data: { ...baru, ...(await kolomPassword(passwordBaru)) } });
  return { nama: baru.nama, kolom };
}

/**
 * Admin mengubah data akun siswa dan guru, termasuk password yang ditampilkan apa adanya di Data master.
 * - SISWA: Admin Grup hanya untuk siswa dan kelas tujuan di grupnya. Admin Utama tanpa batasan grup.
 * - GURU: hanya Admin Utama.
 * - `passwordBaru` kosong berarti password tidak diubah. Nilai password tidak pernah ditulis ke log.
 */
export async function PUT(req: Request) {
  try {
    const a = await aksesAdmin();
    const b = await req.json().catch(() => ({}));
    const id = Number(b.id);
    if (!Number.isInteger(id)) throw new GalatApi(400, 'Permintaan tidak valid.');
    const data: Record<string, unknown> = b.data ?? {};
    const passwordBaru = periksaPasswordBaru(b.passwordBaru);

    const hasil = await ubahAkun(b.tipe, a, id, data, passwordBaru);
    await catatLog({
      kode: 'AKUN_DIUBAH',
      aktorTipe: 'ADMIN',
      aktorId: a.admin.id,
      data: { tipe: b.tipe, id, nama: hasil.nama, kolom: hasil.kolom, passwordDiubah: passwordBaru !== null },
      ctx: konteksDari(req),
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(e);
  }
}

async function ubahAkun(tipe: unknown, a: Akses, id: number, data: Record<string, unknown>, passwordBaru: string | null): Promise<Hasil> {
  if (tipe === 'SISWA') return ubahSiswa(a, id, data, passwordBaru);
  if (tipe === 'GURU') return ubahGuru(a, id, data, passwordBaru);
  throw new GalatApi(400, 'Permintaan tidak valid.');
}
