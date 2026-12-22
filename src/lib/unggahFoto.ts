/**
 * Aturan unggah foto/PDF lembar hitungan (Jo #2). Fungsi murni tanpa akses DB agar mudah diuji.
 * Siswa mengunggah setelah selesai ujian (`jamKumpul` terisi), sampai N menit setelah jam selesai sesi.
 * N = `SesiUjian.durasiUnggahMenit ?? Pengaturan.durasiUnggahFotoMenit`, terpisah dari toleransi edit/kumpul.
 */
import { MENIT_MS } from './satuanWaktu';

// Saran #6: tidak ada batas jumlah file; yang dibatasi hanya ukuran per file.
export const MAKS_BYTE_LAMPIRAN = 10 * 1024 * 1024;
export const DURASI_UNGGAH_MIN = 1;
export const DURASI_UNGGAH_MAKS = 120;

export const PESAN_UNGGAH_DITUTUP = 'Waktu unggah lembar hitungan sudah habis. Hubungi pengawas di ruangan.';
/** Saran #5: ditampilkan bila siswa mau keluar ke beranda padahal belum ada foto yang diunggah. */
export const PESAN_WAJIB_UNGGAH = 'Mohon upload lembar hitungan sebelum keluar ruangan';

export type StatusUnggah = 'BELUM_SELESAI' | 'TERBUKA' | 'DITUTUP';

export type JenisLampiran = { mime: 'image/png' | 'image/jpeg' | 'image/heic' | 'application/pdf'; ekstensi: 'png' | 'jpg' | 'heic' | 'pdf' };

/** Jam tutup jendela unggah: N menit setelah jam selesai sesi (Jo #2). */
export function batasUnggahFoto(selesai: Date, menit: number) {
  return new Date(selesai.getTime() + menit * MENIT_MS);
}

/** Durasi efektif per sesi; `bawaan` true bila sesi memakai default global dari Pengaturan. */
export function durasiUnggahEfektif(durasiSesi: number | null, durasiGlobal: number) {
  return durasiSesi == null ? { menit: durasiGlobal, bawaan: true } : { menit: durasiSesi, bawaan: false };
}

/** Jo #2: belum kumpul → belum boleh; sudah kumpul → boleh sampai batas; tepat di batas sudah ditutup. */
export function statusUnggah({ jamKumpul, selesai, menit, now }: { jamKumpul: Date | null; selesai: Date; menit: number; now: Date }): StatusUnggah {
  if (!jamKumpul) return 'BELUM_SELESAI';
  return now.getTime() < batasUnggahFoto(selesai, menit).getTime() ? 'TERBUKA' : 'DITUTUP';
}

/**
 * Saran #5: siswa belum boleh keluar ke beranda bila paket meminta foto, jendela masih terbuka, dan belum ada satu pun file.
 * `sekarang` dan `batas` dalam milidetik (jam server tersinkron). Sesudah jendela tutup, siswa boleh keluar walau tanpa foto.
 */
export function bolehKeluarTanpaFoto({
  perlu,
  status,
  jumlahLampiran,
  sekarang,
  batas,
}: {
  perlu: boolean;
  status: StatusUnggah;
  jumlahLampiran: number;
  sekarang: number;
  batas: number;
}): boolean {
  const wajibUnggah = perlu && status === 'TERBUKA' && sekarang < batas && jumlahLampiran === 0;
  return !wajibUnggah;
}

const SIGNATURE_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const SIGNATURE_JPEG = [0xff, 0xd8, 0xff];
const SIGNATURE_PDF = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

const diawaliDengan = (isi: Uint8Array, signature: number[]) => isi.length >= signature.length && signature.every((b, i) => isi[i] === b);

export type JenisPngJpeg = { mime: 'image/png'; ekstensi: 'png' } | { mime: 'image/jpeg'; ekstensi: 'jpg' };

/**
 * PNG atau JPEG dari signature isinya; null untuk jenis lain. Satu sumber signature PNG/JPEG (P3-35), boleh dipakai
 * ulang di luar lampiran hitungan (mis. unggah gambar soal di `api/unggah`, yang masih menulis signature sendiri).
 * `Buffer` Node juga `Uint8Array`, jadi bisa langsung dioper.
 */
export function deteksiPngJpeg(isi: Uint8Array): JenisPngJpeg | null {
  if (diawaliDengan(isi, SIGNATURE_PNG)) return { mime: 'image/png', ekstensi: 'png' };
  if (diawaliDengan(isi, SIGNATURE_JPEG)) return { mime: 'image/jpeg', ekstensi: 'jpg' };
  return null;
}

/** Brand HEIC/HEIF (foto iPhone) di kotak `ftyp` ISO BMFF: byte 4–7 = "ftyp", byte 8–11 = brand utama. */
const BRAND_HEIC = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'heif', 'mif1', 'msf1']);
function heic(isi: Uint8Array) {
  if (isi.length < 12) return false;
  const teks = (a: number, b: number) => String.fromCharCode(...isi.subarray(a, b));
  return teks(4, 8) === 'ftyp' && BRAND_HEIC.has(teks(8, 12));
}

/**
 * Jenis file dari isinya (magic bytes), bukan dari ekstensi atau MIME kiriman browser. Null bila bukan PNG/JPEG/HEIC/PDF.
 * HEIC diterima (keputusan Jo 8 Des) untuk berjaga bila iPhone tidak mengonversinya ke JPEG. Chrome/Firefox di laptop
 * belum bisa menampilkan HEIC, jadi staf mengunduh filenya (dibuka di Safari, aplikasi Foto Windows/Mac, dsb.).
 */
export function deteksiJenisLampiran(isi: Uint8Array): JenisLampiran | null {
  const gambar = deteksiPngJpeg(isi);
  if (gambar) return gambar;
  if (diawaliDengan(isi, SIGNATURE_PDF)) return { mime: 'application/pdf', ekstensi: 'pdf' };
  if (heic(isi)) return { mime: 'image/heic', ekstensi: 'heic' };
  return null;
}

/** Isian durasi per sesi: null = kembali ke default global; selain itu bilangan bulat 1–120 menit. */
export function bacaDurasiUnggah(nilai: unknown): { valid: true; menit: number | null } | { valid: false } {
  if (nilai === null) return { valid: true, menit: null };
  if (typeof nilai === 'number' && Number.isInteger(nilai) && nilai >= DURASI_UNGGAH_MIN && nilai <= DURASI_UNGGAH_MAKS) return { valid: true, menit: nilai };
  return { valid: false };
}

/** Nama asli file untuk ditampilkan saja (bukan untuk path): tanpa folder dan karakter kontrol, maks. 120 karakter. */
export function rapikanNamaAsli(nama: string) {
  const dasar = nama.split(/[\\/]/).pop() ?? '';
  const bersih = dasar.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);
  return bersih || 'lembar-hitungan';
}

/** Respons file lampiran (siswa pemilik maupun staf): tidak di-cache dan tidak boleh ditebak jenisnya oleh browser. */
export function responsLampiran(lampiran: { namaAsli: string; mime: string }, isi: Uint8Array) {
  const headers: Record<string, string> = {
    'Content-Type': lampiran.mime,
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(lampiran.namaAsli)}`,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  if (lampiran.mime.startsWith('image/')) headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'";
  return new Response(new Uint8Array(isi), { headers });
}
