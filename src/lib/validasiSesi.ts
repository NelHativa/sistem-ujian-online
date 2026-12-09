import { GalatApi } from './guruApi';

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
const POLA_JAM = /^\d{2}:\d{2}$/;
const SELISIH_WIB_MS = 7 * 60 * 60_000;

/** Tanggal (YYYY-MM-DD) dan jam (HH:MM) dari form admin, ditafsirkan sebagai WIB, bukan zona proses server (WAKTU-01). */
export function waktuWIB(tanggal: string, jam: string) {
  const instan = POLA_TANGGAL.test(tanggal) && POLA_JAM.test(jam) ? new Date(`${tanggal}T${jam}:00+07:00`) : null;
  // Tanggal mustahil (2026-02-31) dan jam di luar 00:00–23:59 (24:00) bergeser saat diubah balik ke WIB, jadi tidak cocok lagi.
  const cocok = instan !== null && !Number.isNaN(instan.getTime()) && new Date(instan.getTime() + SELISIH_WIB_MS).toISOString().slice(0, 16) === `${tanggal}T${jam}`;
  if (!cocok) throw new GalatApi(400, 'Tanggal atau jam tidak valid.');
  return instan;
}

/** Jadwal sesi baru (SESI-01): selesai harus setelah mulai dan belum lewat. Sesi yang sedang berlangsung tetap boleh. */
export function periksaJadwal(mulai: Date, selesai: Date, sekarang: Date) {
  if (selesai <= mulai) throw new GalatApi(400, 'Jam selesai harus setelah jam mulai.');
  // Penjadwal akan langsung menutup sesi yang sudah lewat dan menandai semua siswa Tidak hadir (belum ada fitur edit/hapus sesi).
  if (selesai <= sekarang) throw new GalatApi(400, 'Jam selesai sudah lewat. Periksa kembali tanggal dan jam sesi.');
}

/** Daftar id dari form: buang duplikat, nilai non-bilangan bulat, dan nilai tidak positif (id tabel selalu positif). */
export function bilanganUnik(input: unknown) {
  const daftar = Array.isArray(input) ? input : [];
  return [...new Set(daftar.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
}
