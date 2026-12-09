import { randomBytes } from 'crypto';
import { mkdir, readFile, unlink, writeFile } from 'fs/promises';
import path from 'path';

/**
 * Satu-satunya modul yang menyentuh folder unggahan di disk (Jo #2).
 * Folder dasar dari `UPLOAD_DIR` (relatif ke cwd bila bukan path absolut), default `data/uploads`.
 * Gambar soal disimpan langsung di folder dasar; lampiran hitungan siswa di `<dasar>/lampiran/<sesiId>/<namaFile>`.
 * Bila nanti pindah ke object storage, cukup modul ini yang diganti.
 */
export const FOLDER_DASAR = path.resolve(process.cwd(), process.env.UPLOAD_DIR?.trim() || path.join('data', 'uploads'));

const FOLDER_LAMPIRAN = path.join(FOLDER_DASAR, 'lampiran');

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

/** Menghapus lampiran dari disk. File yang sudah tidak ada dianggap berhasil dihapus. */
export async function hapusLampiran(sesiId: number, namaFile: string) {
  try {
    await unlink(pathLampiran(sesiId, namaFile).lengkap);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
}
