import path from 'path';
import { FOLDER_DASAR } from './penyimpanan';

/** Folder gambar soal: folder dasar unggahan (`UPLOAD_DIR`, default `data/uploads`). */
export const FOLDER_UNGGAHAN = FOLDER_DASAR;

export function namaAman(nama: string) {
  const base = path.basename(nama);
  return /^[a-zA-Z0-9._-]+$/.test(base) ? base : null;
}
