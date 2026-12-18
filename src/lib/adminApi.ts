import { PESAN_GANTI_PASSWORD_API, adminLogin } from './auth';
import { prisma } from './db';
import { GalatApi } from './galatApi';
import { idSah } from './idParam';

export async function aksesAdmin() {
  const a = await adminLogin();
  if (!a) throw new GalatApi(401, 'Harus login sebagai admin.');
  if (a.admin.harusGantiPassword) throw new GalatApi(403, PESAN_GANTI_PASSWORD_API);
  return a;
}

/** Admin hanya boleh mengelola sesi yang kelasnya berada di grupnya. */
export async function aksesSesiAdmin(sesiId: number) {
  const a = await aksesAdmin();
  // P3-15: id tidak sah (NaN, pecahan, di luar int4) menjadi 404, bukan galat Prisma.
  if (!idSah(sesiId)) throw new GalatApi(404, 'Sesi tidak ditemukan.');
  const sesi = await prisma.sesiUjian.findUnique({
    where: { id: sesiId },
    include: { kelas: { include: { kelas: true } }, paket: { include: { mapel: true, guru: true } } },
  });
  if (!sesi) throw new GalatApi(404, 'Sesi tidak ditemukan.');
  if (!sesi.kelas.some((k) => a.grupIds.includes(k.kelas.grupId))) throw new GalatApi(403, 'Sesi ini di luar grup Anda.');
  return { ...a, sesi };
}

/** Sesi Reguler induk dari sesi mana pun dalam satu keluarga (susulan menunjuk induknya), dengan pemeriksaan cakupan admin yang sama. */
export async function aksesSesiInduk(sesiId: number) {
  let r = await aksesSesiAdmin(sesiId);
  // Data lama bisa menunjuk susulan lain sebagai induk, jadi naik sampai sesi Reguler. Batas langkah melindungi dari data melingkar.
  for (let langkah = 0; r.sesi.sesiIndukId !== null; langkah++) {
    if (langkah >= BATAS_RANTAI_INDUK) throw new GalatApi(409, 'Rantai sesi induk tidak valid.');
    r = await aksesSesiAdmin(r.sesi.sesiIndukId);
  }
  return r;
}

const BATAS_RANTAI_INDUK = 10;

/** Data yang hanya dikelola Admin Utama (grup kelas, guru, mapel). `pesan` menyebut data yang dimaksud. */
export async function aksesAdminUtama(pesan = 'Hanya Admin Utama yang dapat mengelola grup kelas.') {
  const a = await aksesAdmin();
  if (a.admin.peran !== 'UTAMA') throw new GalatApi(403, pesan);
  return a;
}

/** Kelas harus ada dan grupnya berada dalam cakupan admin. */
export async function kelasDalamCakupan(grupIds: number[], kelasId: number) {
  const kelas = await prisma.kelas.findUnique({ where: { id: kelasId } });
  if (!kelas) throw new GalatApi(404, 'Kelas tidak ditemukan.');
  if (!grupIds.includes(kelas.grupId)) throw new GalatApi(403, 'Kelas ini di luar grup Anda.');
  return kelas;
}

/** Grup kelas tujuan harus ada dan berada dalam cakupan admin. */
export async function grupDalamCakupan(grupIds: number[], grupId: number) {
  const grup = await prisma.grupKelas.findUnique({ where: { id: grupId } });
  if (!grup) throw new GalatApi(404, 'Grup kelas tidak ditemukan.');
  if (!grupIds.includes(grup.id)) throw new GalatApi(403, 'Grup kelas ini di luar grup Anda.');
  return grup;
}
