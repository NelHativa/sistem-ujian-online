// Pembaca kolom Json dari Prisma. Nilainya sudah berupa objek atau array, jadi tidak perlu JSON.parse.
// Prisma hanya diimpor sebagai tipe, sehingga modul ini aman dipakai di komponen klien.
import type { Prisma } from '@prisma/client';

/** Objek dari kolom Json. Nilai yang bukan objek (termasuk null) dibaca sebagai objek kosong. */
export function objekJson(nilai: Prisma.JsonValue | undefined): Record<string, unknown> {
  return nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai) ? nilai : {};
}

/** Daftar teks dari kolom Json berupa array, mis. nama file gambar. Nilai lain dibaca sebagai daftar kosong. */
export function daftarTeks(nilai: Prisma.JsonValue | undefined): string[] {
  return Array.isArray(nilai) ? nilai.filter((v): v is string => typeof v === 'string') : [];
}

/** Poin esai per soal dari kolom Json (`{ soalId: poin }`). Entri yang bukan angka dilewati. */
export function poinEsaiDariJson(nilai: Prisma.JsonValue | undefined): Record<string, number> {
  return Object.fromEntries(Object.entries(objekJson(nilai)).filter((e): e is [string, number] => typeof e[1] === 'number'));
}
