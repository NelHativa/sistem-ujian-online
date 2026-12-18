import { normalGuru, normalSiswa, type DataGuru, type DataSiswa } from './dataMaster';
import { GalatApi } from './galatApi';
import { pesanGalatRumus } from './galatRumus';

/**
 * Modul impor data master tanpa akses database. Berkas Excel dibaca lewat `excelImpor.ts`, lalu baris-barisnya diperiksa di sini.
 * Urutan kolom di sini adalah urutan kolom di templat dan di berkas.
 */
export type JenisImpor = 'siswa' | 'guru';

export type KolomImpor = { nama: string; lebar: number; teksSaja?: boolean; keterangan: string; contoh: string };

export const KOLOM_IMPOR: Record<JenisImpor, readonly KolomImpor[]> = {
  siswa: [
    { nama: 'NIS', lebar: 12, teksSaja: true, keterangan: '3–20 karakter: huruf, angka, titik, atau strip. Wajib, dan belum boleh dipakai siswa lain.', contoh: '2024001' },
    { nama: 'NISN', lebar: 14, teksSaja: true, keterangan: '10 digit angka. Kosongkan bila belum ada. Login memakai NISN bila ada, selain itu NIS.', contoh: '0012345678' },
    { nama: 'Nama', lebar: 30, keterangan: '2–100 karakter.', contoh: 'Budi Santoso' },
    { nama: 'Tanggal Lahir', lebar: 16, keterangan: 'Tanggal lahir. Password awal siswa adalah tanggal ini (YYYYMMDD). Format: YYYY-MM-DD, DD-MM-YYYY, atau DD/MM/YYYY.', contoh: '17/05/2010' },
    { nama: 'L/P', lebar: 8, keterangan: 'L untuk laki-laki, P untuk perempuan.', contoh: 'L' },
    { nama: 'No Urut', lebar: 10, keterangan: 'Nomor urut dalam kelas, 1–999.', contoh: '5' },
    { nama: 'Kelas', lebar: 14, keterangan: 'Nama kelas persis seperti di menu Kelas, mis. XI IPA 1. Kelas harus berada dalam grup Anda.', contoh: 'XI IPA 1' },
  ],
  guru: [
    { nama: 'Nomor Induk', lebar: 22, teksSaja: true, keterangan: 'Angka saja, 4–20 digit. Belum boleh dipakai guru lain.', contoh: '198503102010011001' },
    { nama: 'Jenis Nomor', lebar: 14, keterangan: 'NUPTK, NRG, NPK, atau INTERNAL.', contoh: 'NUPTK' },
    { nama: 'Nama', lebar: 30, keterangan: '2–100 karakter.', contoh: 'Dr. Ahmad Fauzi, M.Pd.' },
    { nama: 'Tanggal Lahir', lebar: 16, keterangan: 'Sama seperti siswa. Password awal guru adalah tanggal lahir, dan wajib diganti saat login pertama.', contoh: '10/03/1985' },
  ],
};

export const BATAS_BARIS_IMPOR = 1000;

export type GalatBaris = { baris: number; pesan: string };

/** Baris yang lolos pemeriksaan. `baris` adalah nomor baris di Excel, `nilai` teks sel seperti di berkas (untuk pratinjau). */
export type BarisBersih<T> = { baris: number; nilai: string[]; data: T };

export type HasilPeriksa<T> = { valid: BarisBersih<T>[]; galat: GalatBaris[] };

export type KelasImpor = { id: number; dalamCakupan: boolean };

export type KonteksSiswa = { kelasPerNama: Map<string, KelasImpor>; nisAda: Set<string>; nisnAda: Set<string> };

export type KonteksGuru = { nomorIndukAda: Set<string> };

export function jenisImporDari(nilai: unknown): JenisImpor {
  if (nilai === 'siswa' || nilai === 'guru') return nilai;
  throw new GalatApi(400, 'Jenis impor harus siswa atau guru.');
}

/**
 * Mengubah nilai sel ExcelJS menjadi teks. Angka tidak diberi ".0" (NIS sering terbaca angka). Tanggal memakai getter UTC,
 * karena ExcelJS membacanya sebagai tengah malam UTC. Rich text, formula, dan hyperlink diambil teksnya. Galat rumus ("#N/A") dan rumus tanpa hasil
 * ("=A1") tetap berupa teks, supaya barisnya ditolak lewat pesanGalatRumus(), bukan dibaca kosong.
 */
export function nilaiSel(nilai: unknown): string {
  if (typeof nilai === 'string') return nilai.trim();
  if (typeof nilai === 'number') return Number.isFinite(nilai) ? String(nilai) : '';
  if (typeof nilai === 'boolean') return nilai ? 'TRUE' : 'FALSE';
  if (nilai instanceof Date) return tanggalIsoUtc(nilai);
  if (!adalahObjek(nilai)) return '';
  if ('richText' in nilai) return daftar(nilai.richText).map((p) => nilaiSel(adalahObjek(p) ? p.text : '')).join('').trim();
  if ('error' in nilai) return String(nilai.error);
  if ('result' in nilai && nilai.result != null) return nilaiSel(nilai.result);
  if ('formula' in nilai || 'sharedFormula' in nilai) return `=${'formula' in nilai ? nilai.formula : nilai.sharedFormula}`;
  if ('text' in nilai) return nilaiSel(nilai.text);
  return '';
}

/** DD-MM-YYYY atau DD/MM/YYYY diubah ke YYYY-MM-DD. Bentuk lain dibiarkan, lalu diperiksa normalSiswa/normalGuru. */
export function tanggalUntukNormal(teks: string): string {
  const cocok = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(teks);
  if (!cocok) return teks;
  const [, tanggal, bulan, tahun] = cocok;
  return `${tahun}-${bulan.padStart(2, '0')}-${tanggal.padStart(2, '0')}`;
}

/** Baris pertama berkas harus memuat kolom templat, sesuai urutannya. */
export function headerCocok(header: string[], jenis: JenisImpor): boolean {
  return KOLOM_IMPOR[jenis].every((k, i) => (header[i] ?? '').trim() === k.nama);
}

/** Baris data yang tidak kosong. Baris kosong tidak dihitung dan tidak diperiksa. */
export function barisTerisi(baris: string[][]): string[][] {
  return baris.filter((sel) => !barisKosong(sel));
}

export function terlampauiBatasBaris(baris: string[][]): boolean {
  return barisTerisi(baris).length > BATAS_BARIS_IMPOR;
}

/** Nilai sebuah kolom dari semua baris, tanpa sel kosong. Dipakai untuk mengambil NIS/NISN dari berkas sebelum mencocokkan database. */
export function kumpulkanNilai(baris: string[][], jenis: JenisImpor, namaKolom: string): string[] {
  return baris.map((sel) => petakanKolom(sel, KOLOM_IMPOR[jenis])[namaKolom]).filter((nilai) => nilai !== '');
}

/**
 * `baris` berisi baris data saja (tanpa header): elemen ke-0 adalah baris 2 di Excel.
 * Setiap baris yang lolos masuk `valid`, yang gagal masuk `galat` dengan pesan pertama yang ditemukan.
 */
export function periksaBarisSiswa(baris: string[][], konteks: KonteksSiswa): HasilPeriksa<DataSiswa> {
  const nisDiFile = new Map<string, number>();
  const nisnDiFile = new Map<string, number>();
  return periksaBaris(baris, KOLOM_IMPOR.siswa, (isi, nomor) => {
    const data = dataSiswaDari(isi, konteks);
    cekUnik('NIS', data.nis, konteks.nisAda, nisDiFile, 'siswa');
    if (data.nisn) cekUnik('NISN', data.nisn, konteks.nisnAda, nisnDiFile, 'siswa');
    nisDiFile.set(data.nis, nomor);
    if (data.nisn) nisnDiFile.set(data.nisn, nomor);
    return data;
  });
}

/** Sama seperti periksaBarisSiswa, untuk nomor induk guru. */
export function periksaBarisGuru(baris: string[][], konteks: KonteksGuru): HasilPeriksa<DataGuru> {
  const nomorDiFile = new Map<string, number>();
  return periksaBaris(baris, KOLOM_IMPOR.guru, (isi, nomor) => {
    const data = dataGuruDari(isi);
    cekUnik('Nomor induk', data.nomorInduk, konteks.nomorIndukAda, nomorDiFile, 'guru');
    nomorDiFile.set(data.nomorInduk, nomor);
    return data;
  });
}

/** Memeriksa tiap baris tidak kosong. Galat GalatApi dicatat per baris, galat lain dilempar ulang. */
function periksaBaris<T>(baris: string[][], kolom: readonly KolomImpor[], periksaSatu: (isi: Record<string, string>, nomor: number) => T): HasilPeriksa<T> {
  const hasil: HasilPeriksa<T> = { valid: [], galat: [] };
  for (const [indeks, sel] of baris.entries()) {
    if (barisKosong(sel)) continue;
    const nomor = indeks + 2;
    const isi = petakanKolom(sel, kolom);
    try {
      const galatRumus = pesanGalatRumus(sel, kolom);
      if (galatRumus) throw new GalatApi(400, galatRumus);
      const data = periksaSatu(isi, nomor);
      hasil.valid.push({ baris: nomor, nilai: kolom.map((k) => isi[k.nama]), data });
    } catch (e) {
      if (!(e instanceof GalatApi)) throw e;
      hasil.galat.push({ baris: nomor, pesan: e.pesan });
    }
  }
  return hasil;
}

function dataSiswaDari(isi: Record<string, string>, konteks: KonteksSiswa): DataSiswa {
  const kelas = isi['Kelas'];
  if (kelas === '') throw new GalatApi(400, 'Kelas belum diisi.');
  const info = konteks.kelasPerNama.get(kelas);
  if (!info) throw new GalatApi(400, `Kelas "${kelas}" tidak dikenal. Tulis nama kelas persis seperti di menu Kelas.`);
  if (!info.dalamCakupan) throw new GalatApi(400, `Kelas ${kelas} di luar grup Anda.`);
  return normalSiswa({
    nis: isi['NIS'],
    nisn: isi['NISN'],
    nama: isi['Nama'],
    tglLahir: tanggalUntukNormal(isi['Tanggal Lahir']),
    jk: isi['L/P'].toUpperCase(),
    noUrut: isi['No Urut'],
    kelasId: info.id,
  });
}

function dataGuruDari(isi: Record<string, string>): DataGuru {
  return normalGuru({
    nomorInduk: isi['Nomor Induk'],
    jenisNomor: isi['Jenis Nomor'].toUpperCase(),
    nama: isi['Nama'],
    tglLahir: tanggalUntukNormal(isi['Tanggal Lahir']),
  });
}

/** Nilai unik harus belum ada di database dan belum dipakai baris valid sebelumnya di file ini. */
function cekUnik(label: string, nilai: string, adaDiDb: Set<string>, diFile: Map<string, number>, pemilik: 'siswa' | 'guru') {
  if (adaDiDb.has(nilai)) throw new GalatApi(400, `${label} sudah dipakai ${pemilik} lain.`);
  const pertama = diFile.get(nilai);
  if (pertama !== undefined) throw new GalatApi(400, `${label} sama dengan baris ${pertama} di file ini.`);
}

function petakanKolom(sel: string[], kolom: readonly KolomImpor[]): Record<string, string> {
  const isi: Record<string, string> = {};
  kolom.forEach((k, i) => {
    isi[k.nama] = (sel[i] ?? '').trim();
  });
  return isi;
}

function barisKosong(sel: string[]): boolean {
  return sel.every((s) => s.trim() === '');
}

function tanggalIsoUtc(tanggal: Date): string {
  if (Number.isNaN(tanggal.getTime())) return '';
  const dua = (n: number) => String(n).padStart(2, '0');
  return `${tanggal.getUTCFullYear()}-${dua(tanggal.getUTCMonth() + 1)}-${dua(tanggal.getUTCDate())}`;
}

function adalahObjek(nilai: unknown): nilai is Record<string, unknown> {
  return typeof nilai === 'object' && nilai !== null && !Array.isArray(nilai);
}

function daftar(nilai: unknown): unknown[] {
  return Array.isArray(nilai) ? nilai : [];
}
