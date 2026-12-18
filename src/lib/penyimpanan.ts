import { randomBytes } from 'crypto';
import { existsSync } from 'fs';
import { lstat, mkdir, readdir, readFile, realpath, rmdir, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { namaGambarUnggahan } from './retensi';
import { namaAman } from './unggahan';

/**
 * Satu-satunya modul yang menyentuh folder unggahan di disk (Jo #2, P3-16).
 * Folder dasar dari `UPLOAD_DIR` (relatif ke cwd bila bukan path absolut), default `data/uploads`.
 * Gambar soal disimpan langsung di folder dasar; lampiran hitungan siswa di `<dasar>/lampiran/<sesiId>/<namaFile>`.
 * Bila nanti pindah ke object storage, cukup modul ini yang diganti.
 *
 * Fungsi pembersihan (daftar*, hapus*) menerima folder dasar sebagai argumen supaya test memakai folder sementaranya sendiri; aplikasi memakai bawaannya.
 * Penghapusan hanya untuk file biasa dengan nama sesuai pola, di dalam folder dasar yang sudah di-resolve, tanpa tautan simbolik di jalurnya.
 */
export const FOLDER_DASAR = path.resolve(process.cwd(), process.env.UPLOAD_DIR?.trim() || path.join('data', 'uploads'));

const FOLDER_LAMPIRAN = path.join(FOLDER_DASAR, 'lampiran');

/** File di folder unggahan, untuk hitungan dan pembersihan. */
export type BerkasDisk = { nama: string; ukuran: number; diubah: Date };

const kodeGalat = (e: unknown) => (e as NodeJS.ErrnoException).code;

// ---- Gambar soal (SOAL-03) ----

/** Path gambar soal di folder dasar, atau null bila nama tidak aman (path traversal, karakter aneh). */
function pathGambar(nama: string) {
  return namaAman(nama) === nama ? path.join(FOLDER_DASAR, nama) : null;
}

/** Menyimpan gambar unggahan guru dengan nama `<awalan><epoch ms>-<8 hex>.<ekstensi>` (pola POLA_GAMBAR_UNGGAHAN) dan mengembalikan namanya. */
export async function simpanGambarSoal(awalan: string, isi: Uint8Array, ekstensi: 'png' | 'jpg') {
  const nama = `${awalan}${Date.now()}-${randomBytes(4).toString('hex')}.${ekstensi}`;
  const lengkap = pathGambar(nama);
  if (!lengkap) throw new Error('Nama gambar tidak sah.');
  await mkdir(FOLDER_DASAR, { recursive: true });
  await writeFile(lengkap, isi, { flag: 'wx' });
  return nama;
}

/** Isi gambar soal, atau null bila nama tidak aman atau file tidak ada. */
export async function bacaGambarSoal(nama: string) {
  const lengkap = pathGambar(nama);
  if (!lengkap) return null;
  try {
    return await readFile(lengkap);
  } catch {
    return null;
  }
}

/** Untuk validasi paket sebelum final (SOAL-08): gambar yang dirujuk soal masih ada di disk. */
export function gambarSoalAda(nama: string) {
  const lengkap = pathGambar(nama);
  return lengkap !== null && existsSync(lengkap);
}

// ---- Pembersihan (P3-08) ----

/**
 * Menghapus satu file biasa di `<dasar>/<bagian...>`. Bagian jalur sudah divalidasi pemanggil terhadap polanya. Folder dasar di-resolve dulu
 * (UPLOAD_DIR boleh berupa tautan), lalu folder file harus tetap di dalamnya dan bukan tautan, dan file-nya harus file biasa (bukan tautan atau folder).
 * `syarat` (opsional) diperiksa terhadap info file tepat sebelum dihapus. Mengembalikan ukuran yang dihapus, atau 0 bila file sudah tidak ada atau tidak lagi
 * memenuhi syarat.
 */
async function hapusBerkasAman(dasar: string, bagian: string[], syarat?: (info: BerkasDisk) => boolean): Promise<number> {
  let dasarAsli: string;
  try {
    dasarAsli = await realpath(dasar);
  } catch (e) {
    if (kodeGalat(e) === 'ENOENT') return 0;
    throw e;
  }
  const lengkap = path.resolve(dasarAsli, ...bagian);
  const folder = path.dirname(lengkap);
  if (folder !== dasarAsli && !folder.startsWith(dasarAsli + path.sep)) throw new Error('Jalur di luar folder unggahan; tidak dihapus.');
  try {
    if ((await realpath(folder)) !== folder) throw new Error('Folder file berupa tautan simbolik; tidak dihapus.');
    const info = await lstat(lengkap);
    if (!info.isFile()) throw new Error('Bukan file biasa; tidak dihapus.');
    if (syarat && !syarat({ nama: path.basename(lengkap), ukuran: info.size, diubah: info.mtime })) return 0;
    await unlink(lengkap);
    return info.size;
  } catch (e) {
    if (kodeGalat(e) === 'ENOENT') return 0;
    throw e;
  }
}

/** File biasa (bukan tautan, bukan folder) di satu folder yang namanya lolos `cocok`. Folder yang tidak ada dianggap kosong. */
async function daftarBerkas(folder: string, cocok: (nama: string) => boolean): Promise<BerkasDisk[]> {
  let isi;
  try {
    isi = await readdir(folder, { withFileTypes: true });
  } catch (e) {
    if (kodeGalat(e) === 'ENOENT' || kodeGalat(e) === 'ENOTDIR') return [];
    throw e;
  }
  const hasil: BerkasDisk[] = [];
  for (const e of isi) {
    if (!e.isFile() || !cocok(e.name)) continue;
    const info = await lstat(path.join(folder, e.name)).catch(() => null);
    if (info?.isFile()) hasil.push({ nama: e.name, ukuran: info.size, diubah: info.mtime });
  }
  return hasil;
}

/** Gambar unggahan guru di folder dasar (tanpa subfolder dan aset contoh), untuk pembersihan gambar tak terpakai. */
export async function daftarGambarUnggahan(dasar = FOLDER_DASAR): Promise<BerkasDisk[]> {
  return daftarBerkas(dasar, namaGambarUnggahan);
}

/**
 * Menghapus satu gambar unggahan; nama di luar pola route unggah ditolak. `syarat` (mis. umur file) diperiksa ulang tepat sebelum dihapus.
 * Mengembalikan ukuran yang dihapus (0 bila sudah tidak ada atau tidak memenuhi syarat).
 */
export async function hapusGambarUnggahan(nama: string, dasar = FOLDER_DASAR, syarat?: (info: BerkasDisk) => boolean): Promise<number> {
  if (!namaGambarUnggahan(nama)) throw new Error('Nama gambar di luar pola unggahan; tidak dihapus.');
  return hapusBerkasAman(dasar, [nama], syarat);
}

/** Id sesi dari folder `lampiran/<sesiId>` yang ada di disk (folder sungguhan, bukan tautan). */
export async function daftarFolderLampiran(dasar = FOLDER_DASAR): Promise<number[]> {
  const folder = path.join(dasar, 'lampiran');
  let isi;
  try {
    if (!(await lstat(folder)).isDirectory()) return [];
    isi = await readdir(folder, { withFileTypes: true });
  } catch (e) {
    if (kodeGalat(e) === 'ENOENT') return [];
    throw e;
  }
  return isi.filter((e) => e.isDirectory() && /^[1-9]\d{0,9}$/.test(e.name)).map((e) => Number(e.name)).filter((id) => id <= 2_147_483_647).sort((a, b) => a - b);
}

/** File lampiran (nama acak buatan simpanLampiran) di folder satu sesi. Folder `lampiran` dan folder sesinya harus folder sungguhan, bukan tautan. */
export async function daftarFileLampiran(sesiId: number, dasar = FOLDER_DASAR): Promise<BerkasDisk[]> {
  if (!Number.isInteger(sesiId) || sesiId <= 0) return [];
  const folder = path.join(dasar, 'lampiran', String(sesiId));
  for (const f of [path.dirname(folder), folder]) {
    const info = await lstat(f).catch(() => null);
    if (!info?.isDirectory()) return [];
  }
  return daftarBerkas(folder, (n) => POLA_NAMA_LAMPIRAN.test(n));
}

/** Ukuran total folder unggahan (rekursif, tanpa mengikuti tautan), untuk halaman kesehatan. Memindai disk: pemanggil wajib menyimpan hasilnya. */
export async function ukuranFolderUnggahan(dasar = FOLDER_DASAR): Promise<{ ukuran: number; jumlahFile: number }> {
  const hasil = { ukuran: 0, jumlahFile: 0 };
  const telusuri = async (folder: string) => {
    let isi;
    try {
      isi = await readdir(folder, { withFileTypes: true });
    } catch (e) {
      if (kodeGalat(e) === 'ENOENT') return;
      throw e;
    }
    for (const e of isi) {
      const lengkap = path.join(folder, e.name);
      if (e.isDirectory()) await telusuri(lengkap);
      else if (e.isFile()) {
        const info = await lstat(lengkap).catch(() => null);
        if (info?.isFile()) {
          hasil.ukuran += info.size;
          hasil.jumlahFile++;
        }
      }
    }
  };
  await telusuri(dasar);
  return hasil;
}

/**
 * Menghapus folder lampiran sesi bila sudah kosong; folder yang masih berisi atau sudah tidak ada dibiarkan. Folder dasar di-resolve dulu (UPLOAD_DIR boleh
 * berupa tautan), lalu jalur folder sesi yang sudah di-resolve harus tepat `<dasar asli>/lampiran/<sesiId>`, jadi tautan di `lampiran` atau di folder sesinya
 * tidak pernah membuat folder di luar folder dasar terhapus.
 */
export async function hapusFolderLampiranKosong(sesiId: number, dasar = FOLDER_DASAR) {
  if (!Number.isInteger(sesiId) || sesiId <= 0) return;
  try {
    const harapan = path.join(await realpath(dasar), 'lampiran', String(sesiId));
    const folder = path.join(dasar, 'lampiran', String(sesiId));
    if ((await realpath(folder)) !== harapan || !(await lstat(harapan)).isDirectory()) return;
    await rmdir(harapan);
  } catch {
    // ENOTEMPTY/ENOENT: dibiarkan.
  }
}

/** Nama file lampiran yang sah: hanya nama acak buatan `simpanLampiran()` (hex + ekstensi yang diizinkan). */
const POLA_NAMA_LAMPIRAN = /^[a-f0-9]{32}\.(png|jpg|heic|pdf)$/;

export type EkstensiLampiran = 'png' | 'jpg' | 'heic' | 'pdf';

/** Path absolut lampiran; melempar bila sesiId atau nama tidak sah, sehingga path traversal tidak mungkin. */
function pathLampiran(sesiId: number, namaFile: string) {
  if (!Number.isInteger(sesiId) || sesiId <= 0) throw new Error('sesiId lampiran tidak sah.');
  if (!POLA_NAMA_LAMPIRAN.test(namaFile)) throw new Error('Nama file lampiran tidak sah.');
  const folder = path.join(FOLDER_LAMPIRAN, String(sesiId));
  const lengkap = path.join(folder, namaFile);
  if (path.dirname(lengkap) !== folder) throw new Error('Nama file lampiran tidak sah.');
  return { folder, lengkap };
}

/** Menyimpan isi lampiran dengan nama acak (crypto) dan mengembalikan nama file itu. */
export async function simpanLampiran(sesiId: number, isi: Uint8Array, ekstensi: EkstensiLampiran) {
  const namaFile = `${randomBytes(16).toString('hex')}.${ekstensi}`;
  const { folder, lengkap } = pathLampiran(sesiId, namaFile);
  await mkdir(folder, { recursive: true });
  await writeFile(lengkap, isi, { flag: 'wx' });
  return namaFile;
}

/** Isi lampiran, atau null bila nama tidak sah atau file tidak ada di disk. */
export async function bacaLampiran(sesiId: number, namaFile: string) {
  try {
    return await readFile(pathLampiran(sesiId, namaFile).lengkap);
  } catch {
    return null;
  }
}

/**
 * Menghapus lampiran dari disk. File yang sudah tidak ada dianggap berhasil dihapus. Tautan simbolik di jalurnya ditolak (lihat hapusBerkasAman).
 * `syarat` (mis. umur file yatim) diperiksa tepat sebelum dihapus. Mengembalikan ukuran yang dihapus.
 */
export async function hapusLampiran(sesiId: number, namaFile: string, dasar = FOLDER_DASAR, syarat?: (info: BerkasDisk) => boolean): Promise<number> {
  pathLampiran(sesiId, namaFile);
  return hapusBerkasAman(dasar, ['lampiran', String(sesiId), namaFile], syarat);
}
