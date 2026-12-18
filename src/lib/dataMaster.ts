import { Prisma } from '@prisma/client';
import type { StatusSiswa } from '@prisma/client';
import type { DataPeriode } from './aturanPeriode';
import { esJenisNomorGuru, esStatusSiswa, TAHUN_LAHIR_GURU, TINGKAT_KELAS, type JenisNomorGuru, type TingkatKelas } from './dataMasterTampilan';
import { GalatApi } from './galatApi';

/** Batas nilai Int PostgreSQL. Id dari form dan URL di atas batas ini tidak mungkin ada. */
const INT_MAKS = 2_147_483_647;
const POLA_NIS = /^[A-Za-z0-9.-]{3,20}$/;
const POLA_NISN = /^\d{10}$/;
const POLA_NOMOR_INDUK = /^\d{4,20}$/;
const TAHUN_LAHIR_SISWA = { dari: 1950, sampai: 2025 } as const;
/** Satu sumber pola username admin: skrip setup produksi dan form akun admin. */
const POLA_USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/i;
const POLA_TAHUN_AJARAN = /^(\d{4})\/(\d{4})$/;

export const PESAN_BUKAN_UTAMA_GURU = 'Hanya Admin Utama yang dapat mengelola data guru.';
export const PESAN_BUKAN_UTAMA_ADMIN = 'Hanya Admin Utama yang dapat mengelola akun admin.';
export const PESAN_BUKAN_UTAMA_MAPEL = 'Hanya Admin Utama yang dapat mengelola mata pelajaran.';
export const PESAN_BUKAN_UTAMA_PERIODE = 'Hanya Admin Utama yang dapat mengatur periode semester.';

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

export type DataAdmin = { nama: string; peran: 'UTAMA' | 'GRUP'; grupIds: number[] };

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

/**
 * Username admin disimpan dalam huruf kecil. Login mencocokkannya tanpa membedakan huruf besar/kecil (api/auth/login),
 * jadi dua username yang hanya beda huruf tidak boleh ada.
 */
export function normalUsername(nilai: unknown): string {
  const username = String(nilai ?? '').trim();
  if (!POLA_USERNAME.test(username)) throw new GalatApi(400, 'Username 3-32 karakter: huruf, angka, titik, garis bawah, atau strip.');
  return username.toLowerCase();
}

/** Isian akun admin. Admin Utama tidak menyimpan grup (mencakup semua), Admin Grup wajib punya minimal satu grup. Username hanya saat tambah. */
export function normalAdmin(b: Record<string, unknown>, denganUsername: false): DataAdmin;
export function normalAdmin(b: Record<string, unknown>, denganUsername: true): DataAdmin & { username: string };
export function normalAdmin(b: Record<string, unknown>, denganUsername: boolean): DataAdmin & { username?: string } {
  const peran = rapikan(b.peran);
  if (peran !== 'UTAMA' && peran !== 'GRUP') throw new GalatApi(400, 'Peran harus Admin Utama atau Admin Grup.');
  const data: DataAdmin = { nama: teksWajib(rapikan(b.nama), 2, 100, 'Nama admin 2–100 karakter.'), peran, grupIds: [] };
  if (peran === 'GRUP') {
    const mentah = Array.isArray(b.grupIds) ? b.grupIds : [];
    const ids = mentah.map((g) => bilanganBulat(g, 1, INT_MAKS, 'Id grup kelas tidak valid.'));
    data.grupIds = [...new Set(ids)];
    if (data.grupIds.length === 0) throw new GalatApi(400, 'Admin Grup wajib punya minimal satu grup kelas.');
  }
  return denganUsername ? { ...data, username: normalUsername(b.username) } : data;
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

/** Periode semester (P3-04). Tumpang tindih dengan periode lain diperiksa saat menyimpan, di simpanPeriode(). */
export function normalPeriode(b: Record<string, unknown>): DataPeriode {
  const tahunAjaran = rapikan(b.tahunAjaran);
  const tahun = POLA_TAHUN_AJARAN.exec(tahunAjaran);
  if (!tahun || Number(tahun[2]) !== Number(tahun[1]) + 1) throw new GalatApi(400, 'Tahun ajaran harus dua tahun berurutan, contoh: 2026/2027.');
  if (b.semester !== 'GANJIL' && b.semester !== 'GENAP') throw new GalatApi(400, 'Pilih semester Ganjil atau Genap.');
  const mulai = tanggalKalender(b.mulai, 'Tanggal mulai tidak valid.');
  const selesai = tanggalKalender(b.selesai, 'Tanggal selesai tidak valid.');
  if (selesai < mulai) throw new GalatApi(400, 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
  if (mulai < `${tahun[1]}-01-01` || selesai > `${tahun[2]}-12-31`) {
    throw new GalatApi(400, `Tanggal periode ${tahunAjaran} harus di dalam tahun ${tahun[1]} atau ${tahun[2]}.`);
  }
  return { tahunAjaran, semester: b.semester, mulai, selesai };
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

export { idDariUrl } from './idParam';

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

/** Tanggal YYYY-MM-DD yang benar-benar ada di kalender, tahun 2000–2100 (menolak salah ketik seperti tahun 0202). */
function tanggalKalender(nilai: unknown, pesan: string): string {
  const teks = rapikan(nilai);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(teks) ? new Date(`${teks}T00:00:00Z`) : null;
  // Tanggal mustahil (30 Februari) bergeser ke bulan lain saat dibentuk ulang, jadi ketahuan di sini.
  if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== teks) throw new GalatApi(400, pesan);
  if (teks < '2000-01-01' || teks > '2100-12-31') throw new GalatApi(400, pesan);
  return teks;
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
