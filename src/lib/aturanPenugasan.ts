/**
 * Aturan penugasan guru (P3-37), murni tanpa database. Satu sumber untuk pertanyaan
 * "apakah guru ini pengampu?", dipakai route dan halaman guru.
 */

/** Guru pengampu: mengajar mapel itu di kelas itu (kelas dan mapel dari penugasan yang sama). Hak koreksi, kunci nilai, log siswa. */
export function mengampuKelas(penugasan: readonly { kelasId: number; mapelId: number }[], kelasId: number, mapelId: number): boolean {
  return penugasan.some((t) => t.kelasId === kelasId && t.mapelId === mapelId);
}

/** Guru mengajar mapel itu, di tingkat tertentu bila `tingkat` diisi. Hak membuat dan menyalin paket. */
export function mengajarMapel(penugasan: readonly { mapelId: number; kelas: { tingkat: string } }[], mapelId: number, tingkat?: string): boolean {
  return penugasan.some((t) => t.mapelId === mapelId && (tingkat === undefined || t.kelas.tingkat === tingkat));
}
