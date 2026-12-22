// Aturan isi soal (SOAL-08), dipakai validasi paket sebelum Final (validasiPaket) dan impor Excel (imporSoal).
// Murni tanpa akses berkas/DB; pemeriksaan keberadaan file gambar ada di validasiPaket.
import { masalahRumus } from './rumus';

export type IsiSoal = { tipe: string; teks: string; bobot: number; opsi: { teks: string; benar: boolean }[] };

/** Masalah isi satu soal tanpa awalan nomor (mis. "teks soal kosong."). Array kosong berarti soal lengkap. */
export function masalahIsiSoal(s: IsiSoal): string[] {
  const masalah: string[] = [];
  if (!s.teks.trim()) masalah.push('teks soal kosong.');
  if (s.bobot < 1) masalah.push('bobot minimal 1.');
  // Rumus yang salah tulis ditolak agar siswa tidak melihat rumus rusak di layar ujian.
  masalah.push(...masalahRumus(s.teks));
  s.opsi.forEach((o, i) => masalahRumus(o.teks).forEach((m) => masalah.push(`opsi ${String.fromCharCode(65 + i)}: ${m}`)));
  if (s.tipe === 'ESAI') return masalah;
  const benar = s.opsi.filter((o) => o.benar).length;
  if (s.opsi.some((o) => !o.teks.trim())) masalah.push('ada opsi jawaban yang kosong.');
  if (s.tipe === 'PG') {
    if (s.opsi.length < 2 || s.opsi.length > 5) masalah.push('pilihan ganda harus 2–5 opsi.');
    if (benar !== 1) masalah.push('pilih tepat satu kunci jawaban.');
  }
  if (s.tipe === 'PGK') {
    if (s.opsi.length < 3 || s.opsi.length > 5) masalah.push('pilihan ganda kompleks harus 3–5 opsi.');
    if (benar < 2) masalah.push('pilihan ganda kompleks perlu minimal dua kunci jawaban.');
  }
  if (s.tipe === 'BS' && benar !== 1) masalah.push('tentukan kunci Benar atau Salah.');
  return masalah;
}

/**
 * P3-49: nomor soal yang harus diubah agar paket kembali bernomor 1..N tanpa celah atau kembar.
 * Masukan sudah terurut (nomor, id). Keluaran hanya soal yang nomornya berubah, urut naik.
 * Menutup celah setelah hapus selalu menurunkan nomor, jadi urutan naik tetap aman bila kelak
 * ada indeks unik (paketId, nomor); nomor kembar hanya mungkin ada sebelum indeks itu dipasang.
 */
export function rencanaNomorUlang(soal: readonly { id: number; nomor: number }[]): { id: number; nomor: number }[] {
  return soal.flatMap((s, i) => (s.nomor === i + 1 ? [] : [{ id: s.id, nomor: i + 1 }]));
}

/**
 * Saran #3: sakelar "Kumpul foto lembar hitungan" paket ikut menyala bila ada soal hitungan yang disimpan.
 * Dipanggil server saat soal ditambah, diedit, atau diimpor; sakelar tidak pernah dimatikan otomatis.
 */
export function perluNyalakanFoto(soal: readonly { hitungan: boolean }[]): boolean {
  return soal.some((s) => s.hitungan);
}
