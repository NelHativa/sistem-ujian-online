// Kunci layar setelah pelanggaran pindah tab / pindah aplikasi (Jo #4, Jo #7).
// Fungsi murni tanpa akses DB, dipakai server (route peristiwa & jawaban) dan perangkat siswa (kunci optimistis).
import { MENIT_MS } from './satuanWaktu';

/** Lama kunci untuk pelanggaran ke-1 dan ke-2, dalam menit. */
export const KUNCI_RINGAN_MENIT = 1;
/** Lama kunci untuk pelanggaran ke-3 dan seterusnya, dalam menit. */
export const KUNCI_BERAT_MENIT = 5;
/** Urutan pelanggaran pertama yang memakai kunci berat dan menandai sirine di dashboard Pantau. */
export const AMBANG_PELANGGARAN_BERAT = 3;


/** Jo #4: pelanggaran ke-1 dan ke-2 dikunci 1 menit, ke-3 dan seterusnya 5 menit. */
export function durasiKunciMenit(urutanPelanggaran: number) {
  return urutanPelanggaran >= AMBANG_PELANGGARAN_BERAT ? KUNCI_BERAT_MENIT : KUNCI_RINGAN_MENIT;
}

export function durasiKunciMs(urutanPelanggaran: number) {
  return durasiKunciMenit(urutanPelanggaran) * MENIT_MS;
}

/** Akhir kunci bila dihitung mulai `sejak` (ms epoch). */
export function hitungTerkunciSampai(urutanPelanggaran: number, sejak: number) {
  return sejak + durasiKunciMs(urutanPelanggaran);
}

/**
 * Kunci yang dihitung ulang sejak siswa kembali ke halaman ujian (Jo #4): tidak pernah memperpendek kunci yang ada,
 * sehingga keluar lama tidak menghindari hukuman.
 */
export function perpanjangKunci(terkunciSampai: number | null, urutanPelanggaran: number, kembaliPada: number) {
  return Math.max(terkunciSampai ?? 0, hitungTerkunciSampai(urutanPelanggaran, kembaliPada));
}

/**
 * Benar bila kunci (`terkunciSampai`, ms epoch) masih berlaku pada `sekarang`; tepat di batas sudah terbuka.
 * Satu-satunya pemeriksaan "terkunci sampai > sekarang" (P3-25): dipakai kunci layar (Jo #4) dan kunci token (Jo #6).
 */
export function sedangTerkunci(terkunciSampai: number | null | undefined, sekarang: number) {
  return terkunciSampai != null && terkunciSampai > sekarang;
}

/** Penanda sirine di dashboard Pantau dinyalakan mulai pelanggaran ke-3 (Jo #7). */
export function pelanggaranBerat(urutanPelanggaran: number) {
  return urutanPelanggaran >= AMBANG_PELANGGARAN_BERAT;
}

/**
 * Jam kejadian peristiwa (ms epoch) untuk menghitung kunci (Jo #4). Perangkat mengirim `t` menurut jam server yang
 * disinkronkan (`jamServerSekarang()`), sehingga peristiwa yang tertahan saat offline dihitung dari saat terjadinya,
 * bukan saat tiba, dan siswa tidak terkunci dua kali untuk pelanggaran yang sama. Dibatasi ke [batasBawah, sekarang];
 * nilai yang tidak sah dianggap `sekarang`. Ini tidak melemahkan penegakan: perangkat yang dimodifikasi pun sudah bisa
 * tidak mengirim peristiwa sama sekali.
 */
export function waktuKejadian(tKlien: unknown, batasBawah: number, sekarang: number) {
  if (typeof tKlien !== 'number' || !Number.isFinite(tKlien)) return sekarang;
  return Math.min(sekarang, Math.max(batasBawah, tKlien));
}
