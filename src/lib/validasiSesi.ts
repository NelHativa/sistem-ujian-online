import { BATAS_RUANG } from './beritaAcara';
import { isoTanggalWIB, jam as jamWIB } from './format';
import { GalatApi } from './galatApi';
import { idSah } from './idParam';

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
const POLA_JAM = /^\d{2}:\d{2}$/;

/** Tanggal (YYYY-MM-DD) dan jam (HH:MM) dari form admin, ditafsirkan sebagai WIB, bukan zona proses server (WAKTU-01). */
export function waktuWIB(tanggal: string, jam: string) {
  const instan = POLA_TANGGAL.test(tanggal) && POLA_JAM.test(jam) ? new Date(`${tanggal}T${jam}:00+07:00`) : null;
  // Tanggal mustahil (2026-02-31) dan jam di luar 00:00–23:59 (24:00) bergeser saat diubah balik ke WIB, jadi tidak cocok lagi.
  // P3-39: dibaca balik lewat helper WIB di format.ts, bukan selisih +7 jam manual.
  const cocok = instan !== null && !Number.isNaN(instan.getTime()) && isoTanggalWIB(instan) === tanggal && jamWIB(instan) === jam;
  if (!cocok) throw new GalatApi(400, 'Tanggal atau jam tidak valid.');
  return instan;
}

/** Jadwal sesi baru atau yang jamnya diubah (SESI-01): selesai harus setelah mulai dan belum lewat. Sesi yang sedang berlangsung tetap boleh. */
export function periksaJadwal(mulai: Date, selesai: Date, sekarang: Date) {
  if (selesai <= mulai) throw new GalatApi(400, 'Jam selesai harus setelah jam mulai.');
  // Penjadwal akan langsung menutup sesi yang sudah lewat dan menandai semua siswa Tidak hadir.
  if (selesai <= sekarang) throw new GalatApi(400, 'Jam selesai sudah lewat. Periksa kembali tanggal dan jam sesi.');
}

/** Daftar id dari form: buang duplikat, dan semua yang bukan id sah (bilangan bulat positif yang muat di kolom int4), supaya id raksasa menjadi 400 dan bukan galat 500 dari Prisma. */
export function bilanganUnik(input: unknown) {
  const daftar = Array.isArray(input) ? input : [];
  return [...new Set(daftar.map(Number).filter(idSah))];
}

/** Sesi yang mencakup kelas dari lebih dari satu grup dilarang (keputusan pemilik proyek 17 Des 2026). Sesi lama yang sudah terlanjur lintas grup tetap bisa dibuka. */
export function periksaSatuGrup(kelas: readonly { grupId: number }[]) {
  if (new Set(kelas.map((k) => k.grupId)).size > 1) throw new GalatApi(400, 'Kelas peserta harus berasal dari satu grup. Buat sesi terpisah untuk grup yang berbeda.');
}

/** Batas terlambat dari form (0 sampai 120 menit). Isian kosong atau bukan angka memakai `Pengaturan.batasTerlambatDefault` (P3-12). */
export function bacaBatasTerlambat(nilai: unknown, bawaan: number) {
  const n = nilai === undefined || nilai === null || nilai === '' ? NaN : Number(nilai);
  return Math.max(0, Math.min(120, Math.round(Number.isFinite(n) ? n : bawaan)));
}

/** Ruang sesi dari form admin (Raka #12): kosong menjadi null, dan paling panjang `BATAS_RUANG` huruf seperti di berita acara. */
export function bacaRuang(nilai: unknown): string | null {
  if (nilai === undefined || nilai === null) return null;
  if (typeof nilai !== 'string') throw new GalatApi(400, 'Ruang tidak valid.');
  const ruang = nilai.trim();
  if (ruang.length > BATAS_RUANG) throw new GalatApi(400, `Nama ruang maksimal ${BATAS_RUANG} huruf.`);
  return ruang || null;
}

/**
 * WAKTU-05: toleransi edit global yang sama dengan atau lebih dari toleransi kumpul sesi menghilangkan fase "hanya kumpul" (toleransiSesi() menjepitnya).
 * Pengaturan tetap disimpan, tetapi Admin Utama diberi tahu jumlah sesi terbuka yang terdampak. Null bila tidak ada.
 */
export function peringatanToleransiEdit(jumlahSesi: number, editMenit: number): string | null {
  if (!jumlahSesi) return null;
  return `Perhatian: ${jumlahSesi} sesi yang belum ditutup punya toleransi kumpul ${editMenit} menit atau kurang. Di sesi itu jawaban langsung dikumpulkan otomatis begitu toleransi edit habis, tanpa masa "hanya kumpul". Naikkan toleransi kumpulnya di halaman Pantau.`;
}
