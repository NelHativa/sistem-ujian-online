import { Prisma } from '@prisma/client';
import type { StatusSiswa } from '@prisma/client';
import { esJenisNomorGuru, esStatusSiswa, TAHUN_LAHIR_GURU, TINGKAT_KELAS, type JenisNomorGuru, type TingkatKelas } from './dataMasterTampilan';
import { GalatApi } from './guruApi';

/** Batas nilai Int PostgreSQL. Id dari form dan URL di atas batas ini tidak mungkin ada. */
const INT_MAKS = 2_147_483_647;
const POLA_NIS = /^[A-Za-z0-9.-]{3,20}$/;
const POLA_NISN = /^\d{10}$/;
const POLA_NOMOR_INDUK = /^\d{4,20}$/;
const TAHUN_LAHIR_SISWA = { dari: 1950, sampai: 2025 } as const;

export const PESAN_BUKAN_UTAMA_GURU = 'Hanya Admin Utama yang dapat mengelola data guru.';
export const PESAN_BUKAN_UTAMA_MAPEL = 'Hanya Admin Utama yang dapat mengelola mata pelajaran.';

export type DataSiswa = {
  nis: string;
  nisn: string | null;
  nama: string;
  tglLahir: string;
  jk: 'L' | 'P';
  noUrut: number;
  kelasId: number;
  status: StatusSiswa;
};

export type DataKelas = {
  nama: string;
  tingkat: TingkatKelas;
  jurusan: string;
  nomor: number;
  grupId: number;
};

export type DataGrup = { nama: string };

export type DataGuru = {
  nomorInduk: string;
  jenisNomor: JenisNomorGuru;
  nama: string;
  tglLahir: string;
};

export type DataMapel = { nama: string };

export type DataPenugasan = { guruId: number; mapelId: number; kelasId: number };

/** Menerima YYYY-MM-DD (dari input date) atau YYYYMMDD, dan selalu mengembalikan YYYYMMDD. Tahun lahir harus dalam rentang `dari`–`sampai`. */
export function tanggalLahirDalamRentang(nilai: unknown, dari: number, sampai: number): string {
  const pesan = `Tanggal lahir tidak valid. Pilih tanggal yang benar (tahun ${dari}–${sampai}).`;
  const teks = rapikan(nilai);
  const ringkas = /^\d{4}-\d{2}-\d{2}$/.test(teks) ? teks.replace(/-/g, '') : teks;
  if (!/^\d{8}$/.test(ringkas)) throw new GalatApi(400, pesan);
  const tahun = Number(ringkas.slice(0, 4));
  const bulan = Number(ringkas.slice(4, 6));
  const tanggal = Number(ringkas.slice(6, 8));
  if (tahun < dari || tahun > sampai) throw new GalatApi(400, pesan);
  // Tanggal mustahil (30 Februari) bergeser ke bulan lain saat dibentuk ulang, jadi ketahuan di sini.
  const kalender = new Date(Date.UTC(tahun, bulan - 1, tanggal));
  if (kalender.getUTCMonth() !== bulan - 1 || kalender.getUTCDate() !== tanggal) throw new GalatApi(400, pesan);
  return ringkas;
}

export function tanggalLahirDariInput(nilai: unknown): string {
  return tanggalLahirDalamRentang(nilai, TAHUN_LAHIR_SISWA.dari, TAHUN_LAHIR_SISWA.sampai);
}

export function normalSiswa(b: Record<string, unknown>): DataSiswa {
  const nis = rapikan(b.nis);
  if (!POLA_NIS.test(nis)) throw new GalatApi(400, 'NIS 3–20 karakter, hanya huruf, angka, titik, atau strip.');
  const nisn = rapikan(b.nisn);
  if (nisn !== '' && !POLA_NISN.test(nisn)) throw new GalatApi(400, 'NISN harus 10 digit angka. Kosongkan bila belum ada.');
  const jk = rapikan(b.jk);
  if (jk !== 'L' && jk !== 'P') throw new GalatApi(400, 'Jenis kelamin harus L atau P.');
  const status = rapikan(b.status) || 'AKTIF';
  if (!esStatusSiswa(status)) throw new GalatApi(400, 'Status siswa tidak valid.');
  return {
    nis,
    nisn: nisn === '' ? null : nisn,
    nama: teksWajib(rapikan(b.nama), 2, 100, 'Nama siswa 2–100 karakter.'),
    tglLahir: tanggalLahirDariInput(b.tglLahir),
    jk,
    noUrut: bilanganBulat(b.noUrut, 1, 999, 'No. urut harus bilangan bulat 1–999.'),
    kelasId: bilanganBulat(b.kelasId, 1, INT_MAKS, 'Pilih kelas untuk siswa.'),
    status,
  };
}

export function normalKelas(b: Record<string, unknown>): DataKelas {
  const nama = teksWajib(rapikan(b.nama), 2, 30, 'Nama kelas 2–30 karakter.');
  const tingkat = TINGKAT_KELAS.find((t) => t === rapikan(b.tingkat));
  if (!tingkat) throw new GalatApi(400, 'Tingkat harus X, XI, atau XII.');
  return {
    nama,
    tingkat,
    jurusan: teksWajib(rapikan(b.jurusan).toUpperCase(), 2, 20, 'Jurusan 2–20 karakter.'),
    nomor: bilanganBulat(b.nomor, 1, 99, 'Nomor kelas harus bilangan bulat 1–99.'),
    grupId: bilanganBulat(b.grupId, 1, INT_MAKS, 'Pilih grup kelas.'),
  };
}

export function normalGrup(b: Record<string, unknown>): DataGrup {
  return { nama: teksWajib(rapikan(b.nama), 2, 50, 'Nama grup kelas 2–50 karakter.') };
}

/** Password awal guru dibentuk dari tglLahir oleh API, jadi field itu tidak disimpan di sini. */
export function normalGuru(b: Record<string, unknown>): DataGuru {
  const nomorInduk = rapikan(b.nomorInduk);
  if (!POLA_NOMOR_INDUK.test(nomorInduk)) throw new GalatApi(400, 'Nomor induk harus angka saja, 4–20 digit.');
  const jenisNomor = rapikan(b.jenisNomor);
  if (!esJenisNomorGuru(jenisNomor)) throw new GalatApi(400, 'Jenis nomor harus NUPTK, NRG, NPK, atau INTERNAL.');
  return {
    nomorInduk,
    jenisNomor,
    nama: teksWajib(rapikan(b.nama), 2, 100, 'Nama guru 2–100 karakter.'),
    tglLahir: tanggalLahirDalamRentang(b.tglLahir, TAHUN_LAHIR_GURU.dari, TAHUN_LAHIR_GURU.sampai),
  };
}

export function normalMapel(b: Record<string, unknown>): DataMapel {
  return { nama: teksWajib(rapikan(b.nama), 2, 60, 'Nama mapel 2–60 karakter.') };
}

export function normalPenugasan(b: Record<string, unknown>): DataPenugasan {
  return {
    guruId: bilanganBulat(b.guruId, 1, INT_MAKS, 'Pilih guru.'),
    mapelId: bilanganBulat(b.mapelId, 1, INT_MAKS, 'Pilih mapel.'),
    kelasId: bilanganBulat(b.kelasId, 1, INT_MAKS, 'Pilih kelas.'),
  };
}

/** Status aktif guru opsional. Bila tidak dikirim, status yang sudah ada dipertahankan. */
export function aktifDariInput(nilai: unknown): boolean | undefined {
  if (nilai === undefined) return undefined;
  if (typeof nilai !== 'boolean') throw new GalatApi(400, 'Status aktif harus benar atau salah.');
  return nilai;
}

/** Teks penugasan untuk log, mis. "Budi Santoso: Matematika XI IPA 1". */
export function teksPenugasan(guru: string, mapel: string, kelas: string): string {
  return `${guru}: ${mapel} ${kelas}`;
}

/** Id dari URL harus bilangan bulat positif. Selain itu data dianggap tidak ada (404). */
export function idDariUrl(teks: string): number {
  const id = /^\d+$/.test(teks) ? Number(teks) : 0;
  if (id < 1 || id > INT_MAKS) throw new GalatApi(404, 'Data tidak ditemukan.');
  return id;
}

/** Body permintaan harus berupa objek JSON. */
export function objekBody(nilai: unknown): Record<string, unknown> {
  if (!adalahObjek(nilai)) throw new GalatApi(400, 'Permintaan tidak valid.');
  return nilai;
}

/**
 * Galat Prisma menjadi 409 yang bisa dibaca admin: P2002 (unik) menyebut kolom yang bentrok,
 * P2003 (data masih dipakai) memakai `pesanTerpakai`. Galat lain dikembalikan apa adanya.
 */
export function terjemahkanGalatPrisma(e: unknown, pesanUnik: Record<string, string>, pesanTerpakai?: string): unknown {
  if (!(e instanceof Prisma.PrismaClientKnownRequestError)) return e;
  if (e.code === 'P2002') return new GalatApi(409, pesanKolomUnik(e.meta?.target, pesanUnik));
  if (e.code === 'P2003' && pesanTerpakai) return new GalatApi(409, pesanTerpakai);
  return e;
}

/** Target P2002 bisa berupa nama kolom atau nama constraint (mis. Siswa_nisn_key). */
function pesanKolomUnik(target: unknown, pesanUnik: Record<string, string>): string {
  const teks = (Array.isArray(target) ? target.join(' ') : String(target ?? '')).toLowerCase();
  // Kunci terpanjang dicek dulu, supaya "nisn" tidak terbaca sebagai "nis". Kunci dibandingkan dalam huruf kecil, karena target memakai huruf kecil (mis. nomorInduk).
  const kunci = Object.keys(pesanUnik)
    .sort((a, b) => b.length - a.length)
    .find((k) => teks.includes(k.toLowerCase()));
  return (kunci && pesanUnik[kunci]) || 'Data sudah dipakai data lain.';
}

function adalahObjek(nilai: unknown): nilai is Record<string, unknown> {
  return typeof nilai === 'object' && nilai !== null && !Array.isArray(nilai);
}

function rapikan(nilai: unknown): string {
  return String(nilai ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

function teksWajib(teks: string, min: number, max: number, pesan: string): string {
  if (teks.length < min || teks.length > max) throw new GalatApi(400, pesan);
  return teks;
}

function bilanganBulat(nilai: unknown, min: number, max: number, pesan: string): number {
  const angka = typeof nilai === 'number' || typeof nilai === 'string' ? Number(nilai) : NaN;
  if (!Number.isInteger(angka) || angka < min || angka > max) throw new GalatApi(400, pesan);
  return angka;
}
