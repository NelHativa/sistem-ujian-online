// Aturan retensi log dan pembersihan data (P3-08; keputusan pemilik proyek 17 Des 2026). Murni (hanya mengimpor `satuanWaktu.ts`), aman dipakai komponen klien.
// Penghapusannya ada di pembersihan.ts (data) dan penyimpanan.ts (file); penjadwal menjalankan retensi lewat penutupan.ts.
import { HARI_MS, JAM_MS } from './satuanWaktu';


/** Log aktivitas siswa dihapus sekian hari setelah guru mengunci nilai kelasnya. */
export const RETENSI_LOG_HARI = 7;
/** Gambar soal tak terpakai, sesi login nonaktif, dan foto hitungan (setelah nilai dikunci) boleh dibersihkan admin setelah sekian hari. */
export const UMUR_PEMBERSIHAN_HARI = 14;
/** Retensi log dan pembuangan catatan login di penjadwal berjalan paling sering sekali per sela ini. */
export const SELA_PEMELIHARAAN_MS = JAM_MS;
/** PercobaanLogin hanya dibutuhkan pembatas percobaan (jendela 15 menit); yang lebih tua dari ini dibuang penjadwal. */
export const UMUR_PERCOBAAN_LOGIN_MS = HARI_MS;

/**
 * Riwayat nilai dan kunci nilai: tidak ikut dihapus retensi log walau dicatat dengan pesertaId. Kode nilai baru di KODE_LOG wajib diputuskan
 * masuk daftar ini atau tidak (dijaga tests/retensi.test.ts).
 */
export const KODE_RIWAYAT_NILAI: readonly string[] = ['NILAI_DIUBAH', 'POIN_ESAI_DIUBAH', 'NILAI_DIKUNCI', 'KUNCI_NILAI_DIBUKA'];

export const PESAN_LOG_DIHAPUS = `Log rinci sudah dihapus (${RETENSI_LOG_HARI} hari setelah nilai dikunci)`;
export const PESAN_FOTO_DIHAPUS = `Foto hitungan sesi ini sudah dihapus (${UMUR_PEMBERSIHAN_HARI} hari setelah nilai dikunci).`;

/** Jenis pembersihan; dicatat di data log PEMBERSIHAN_DATA. LOG_SISWA dan FOTO_HITUNGAN per sesi juga menjadi penanda untuk lini masa dan koreksi. */
export type JenisPembersihan = 'GAMBAR_SOAL' | 'SESI_LOGIN' | 'FOTO_HITUNGAN' | 'LOG_SISWA';
export type AksiSesi = 'FOTO_HITUNGAN' | 'LOG_SISWA' | 'HAPUS_SESI';

const hariSejak = (t: Date, now: Date) => Math.floor((now.getTime() - t.getTime()) / HARI_MS);

/** Kunci yang dibuka (null) membatalkan; kunci ulang menyimpan jam kunci baru, jadi hitungannya mulai lagi. */
export function logBolehDihapus(nilaiDikunciAt: Date | null, now: Date): boolean {
  return nilaiDikunciAt !== null && now.getTime() - nilaiDikunciAt.getTime() >= RETENSI_LOG_HARI * HARI_MS;
}

export function alasanTolakLog(nilaiDikunciAt: Date | null, now: Date): string | null {
  if (nilaiDikunciAt === null) return 'nilai belum dikunci';
  if (logBolehDihapus(nilaiDikunciAt, now)) return null;
  return `baru ${hariSejak(nilaiDikunciAt, now)} hari sejak nilai dikunci (perlu ${RETENSI_LOG_HARI} hari)`;
}

/**
 * Retensi log hanya menyentuh sesi dalam keluarga yang sudah ditutup sebelum (atau tepat saat) nilai kelasnya dikunci. Susulan yang dibuat, berjalan, atau
 * ditutup sesudah kunci dilewati: lognya belum ditinjau guru, dan menghapusnya di tengah ujian merusak lini masa Pantau. Guru yang menilai susulan itu membuka
 * lalu mengunci ulang nilainya, dan hitungan 7 hari dimulai lagi dari kunci baru.
 */
export function alasanTolakSesiLog(ditutupAt: Date | null, nilaiDikunciAt: Date): string | null {
  if (ditutupAt === null) return 'sesi belum ditutup';
  if (ditutupAt.getTime() > nilaiDikunciAt.getTime()) return 'sesi ditutup setelah nilai dikunci (kunci ulang nilainya dulu)';
  return null;
}

/**
 * `kunciKelas`: nilaiDikunciAt setiap kelas di sesi induk. `ditutupKeluarga`: ditutupAt setiap sesi dalam keluarganya (induk dan susulan).
 * 14 hari dihitung dari yang paling akhir di antara kunci nilai terakhir dan penutupan sesi terakhir, supaya foto susulan yang ditutup setelah kunci
 * tetap punya 14 hari untuk dinilai.
 */
export function alasanTolakFoto(kunciKelas: readonly (Date | null)[], ditutupKeluarga: readonly (Date | null)[], now: Date): string | null {
  if (kunciKelas.length === 0) return 'sesi tidak punya kelas';
  if (kunciKelas.some((k) => k === null)) return 'ada kelas yang nilainya belum dikunci';
  if (ditutupKeluarga.some((t) => t === null)) return 'ada sesi susulan yang belum ditutup';
  const kunci = Math.max(...kunciKelas.map((k) => k!.getTime()));
  const acuan = Math.max(kunci, ...ditutupKeluarga.map((t) => t!.getTime()));
  if (now.getTime() - acuan >= UMUR_PEMBERSIHAN_HARI * HARI_MS) return null;
  const sejak = acuan > kunci ? 'sesi terakhir di keluarganya ditutup' : 'nilai terakhir dikunci';
  return `belum ${UMUR_PEMBERSIHAN_HARI} hari sejak ${sejak} (baru ${hariSejak(new Date(acuan), now)} hari)`;
}

export function fotoBolehDihapus(kunciKelas: readonly (Date | null)[], ditutupKeluarga: readonly (Date | null)[], now: Date): boolean {
  return alasanTolakFoto(kunciKelas, ditutupKeluarga, now) === null;
}

/**
 * File lampiran yang sesinya tidak ada lagi di database ini (atau rinciannya sudah dipurge) hanya dibersihkan bila umurnya (mtime) lebih dari 14 hari:
 * bila UPLOAD_DIR dipasangkan dengan database lain, file sesi milik database itu tidak langsung terhapus.
 */
export function berkasYatimBolehDihapus(diubah: Date, now: Date): boolean {
  return now.getTime() - diubah.getTime() > UMUR_PEMBERSIHAN_HARI * HARI_MS;
}

/** Umur file (mtime) lebih dari 14 hari, sama dengan file lampiran yatim. */
export function gambarBolehDihapus(diubah: Date, now: Date): boolean {
  return berkasYatimBolehDihapus(diubah, now);
}

/** Sesi login yang tidak aktif lebih dari 14 hari. Batas tidak aktif login (120 menit) jauh lebih pendek, jadi sesi ini pasti sudah berakhir. */
export function sesiLoginBolehDihapus(lastSeen: Date, now: Date): boolean {
  return now.getTime() - lastSeen.getTime() > UMUR_PEMBERSIHAN_HARI * HARI_MS;
}

export const batasSesiLoginLama = (now: Date) => new Date(now.getTime() - UMUR_PEMBERSIHAN_HARI * HARI_MS);
export const batasKunciLog = (now: Date) => new Date(now.getTime() - RETENSI_LOG_HARI * HARI_MS);

/**
 * Nama gambar soal buatan route unggah: `g<idGuru>-<epoch ms>-<8 hex>.png|jpg` (lihat simpanGambarSoal()). Aset contoh dari seed (mis. `sel-hewan.svg`)
 * dan subfolder tidak pernah cocok, jadi tidak pernah dibersihkan.
 */
export const POLA_GAMBAR_UNGGAHAN = /^g\d+-\d+-[a-f0-9]{8}\.(png|jpg)$/;

export function namaGambarUnggahan(nama: string): boolean {
  return POLA_GAMBAR_UNGGAHAN.test(nama);
}

export function perluPemeliharaan(terakhirMs: number | null, now: Date): boolean {
  return terakhirMs === null || now.getTime() - terakhirMs >= SELA_PEMELIHARAAN_MS;
}
