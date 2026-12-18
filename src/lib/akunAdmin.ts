import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import type { DataAdmin } from './dataMaster';
import { prisma } from './db';
import { GalatApi } from './galatApi';
import { buatPasswordAcak } from './passwordAcak';
import { adaUsernameAdminSama } from './usernameAdmin';

// Raka #9: akun admin per orang, dikelola Admin Utama. Semua perubahan yang bisa mengurangi jumlah Admin Utama aktif berjalan dalam satu
// transaksi yang memegang kunci penasihat (advisory lock) yang sama, jadi dua permintaan bersamaan tidak bisa sama-sama lolos dan
// meninggalkan sistem tanpa Admin Utama.

const KUNCI_ADMIN_UTAMA = 7_270_001;

/** `lingkupIds` membatasi hitungan Admin Utama ke id itu saja. Hanya dipakai test supaya akun admin asli tidak ikut terhitung. */
type Lingkup = { lingkupIds?: number[] };

const PESAN_TERAKHIR = 'Harus tersisa minimal satu Admin Utama yang aktif. Jadikan admin lain sebagai Admin Utama lebih dulu.';
const PESAN_GRUP_HILANG = 'Ada grup kelas yang tidak ditemukan.';
const PESAN_DIRI = 'Anda tidak bisa melakukan ini pada akun sendiri. Minta Admin Utama lain.';

type Tx = Prisma.TransactionClient;

async function kunciAdminUtama(tx: Tx) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${KUNCI_ADMIN_UTAMA})`;
}

async function adaUtamaAktifLain(tx: Tx, kecualiId: number, lingkupIds?: number[]) {
  const n = await tx.admin.count({
    where: { peran: 'UTAMA', aktif: true, id: lingkupIds ? { not: kecualiId, in: lingkupIds } : { not: kecualiId } },
  });
  return n > 0;
}

async function pastikanGrupAda(tx: Tx, grupIds: number[]) {
  if (grupIds.length === 0) return;
  if ((await tx.grupKelas.count({ where: { id: { in: grupIds } } })) !== grupIds.length) throw new GalatApi(400, PESAN_GRUP_HILANG);
}

async function ambilAdmin(tx: Tx, id: number) {
  const admin = await tx.admin.findUnique({ where: { id } });
  if (!admin) throw new GalatApi(404, 'Akun admin tidak ditemukan.');
  return admin;
}

/** Grup bisa terhapus di antara pemeriksaan dan penyimpanan: pelanggaran foreign key (P2003) menjadi 400, bukan 500. */
export function galatGrupHilang(e: unknown): unknown {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003' ? new GalatApi(400, PESAN_GRUP_HILANG) : e;
}

const hashPassword = (password: string) => bcrypt.hash(password, 10);

/** Membuat akun dengan password acak. Password hanya ada di nilai kembalian ini, tidak disimpan sebagai teks. */
export async function tambahAdmin(data: DataAdmin & { username: string }) {
  const password = buatPasswordAcak();
  const passwordHash = await hashPassword(password);
  const admin = await prisma.$transaction(async (tx) => {
    if (await adaUsernameAdminSama(tx, data.username)) {
      throw new GalatApi(409, 'Username sudah dipakai admin lain.');
    }
    await pastikanGrupAda(tx, data.grupIds);
    return tx.admin.create({
      data: {
        username: data.username,
        nama: data.nama,
        peran: data.peran,
        passwordHash,
        harusGantiPassword: true,
        grup: { create: data.grupIds.map((grupId) => ({ grupId })) },
      },
    });
  }).catch((e: unknown) => {
    throw galatGrupHilang(e);
  });
  return { admin, password };
}

/** Mengubah nama, peran, dan grup. Akun sendiri tidak boleh diturunkan dari Admin Utama. */
export async function ubahAdmin(id: number, pelakuId: number, data: DataAdmin, { lingkupIds }: Lingkup = {}) {
  return prisma.$transaction(async (tx) => {
    await kunciAdminUtama(tx);
    const lama = await ambilAdmin(tx, id);
    if (id === pelakuId && data.peran !== lama.peran) throw new GalatApi(409, PESAN_DIRI);
    if (lama.peran === 'UTAMA' && lama.aktif && data.peran !== 'UTAMA' && !(await adaUtamaAktifLain(tx, id, lingkupIds))) throw new GalatApi(409, PESAN_TERAKHIR);
    await pastikanGrupAda(tx, data.grupIds);
    await tx.adminGrup.deleteMany({ where: { adminId: id } });
    return tx.admin.update({
      where: { id },
      data: { nama: data.nama, peran: data.peran, grup: { create: data.grupIds.map((grupId) => ({ grupId })) } },
    });
  }).catch((e: unknown) => {
    throw galatGrupHilang(e);
  });
}

/** Menonaktifkan (sesi login ikut diakhiri) atau mengaktifkan akun. Mengembalikan jumlah sesi login yang diakhiri. */
export async function ubahStatusAdmin(id: number, pelakuId: number, aktif: boolean, { lingkupIds }: Lingkup = {}) {
  return prisma.$transaction(async (tx) => {
    await kunciAdminUtama(tx);
    const lama = await ambilAdmin(tx, id);
    if (lama.aktif === aktif) throw new GalatApi(409, aktif ? 'Akun sudah aktif.' : 'Akun sudah nonaktif.');
    if (!aktif) {
      if (id === pelakuId) throw new GalatApi(409, PESAN_DIRI);
      if (lama.peran === 'UTAMA' && !(await adaUtamaAktifLain(tx, id, lingkupIds))) throw new GalatApi(409, PESAN_TERAKHIR);
    }
    await tx.admin.update({ where: { id }, data: { aktif } });
    if (aktif) return { nama: lama.nama, sesiDiakhiri: 0 };
    const akhir = await tx.sesiLogin.updateMany({ where: { akunTipe: 'ADMIN', akunId: id, aktif: true }, data: { aktif: false } });
    return { nama: lama.nama, sesiDiakhiri: akhir.count };
  });
}

/** Password baru acak, wajib diganti saat login, dan semua sesi login akun itu diakhiri. Password hanya ada di nilai kembalian. */
export async function resetPasswordAdmin(id: number, pelakuId: number) {
  if (id === pelakuId) throw new GalatApi(409, PESAN_DIRI);
  const password = buatPasswordAcak();
  const passwordHash = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    const lama = await ambilAdmin(tx, id);
    await tx.admin.update({ where: { id }, data: { passwordHash, harusGantiPassword: true } });
    const akhir = await tx.sesiLogin.updateMany({ where: { akunTipe: 'ADMIN', akunId: id, aktif: true }, data: { aktif: false } });
    return { nama: lama.nama, password, sesiDiakhiri: akhir.count };
  });
}
