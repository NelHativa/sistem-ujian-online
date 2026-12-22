// Kamus kode log aktivitas (P3-31): satu tempat untuk label lengkap (lini masa, Excel) dan label singkat (kolom Aktivitas di Pantau).
// Kode log baru cukup ditambah di sini. Sengaja tanpa import apa pun, supaya aman dipakai komponen klien tanpa menarik modul server.
// Kode lama jangan dihapus: log lama di database tetap harus bisa ditampilkan.

type KodeLog = { label: string; /** Untuk kolom sempit; bila kosong, label lengkap yang dipakai. */ singkat?: string };

export const KODE_LOG: Record<string, KodeLog> = {
  LOGIN_BERHASIL: { label: 'Login berhasil', singkat: 'Login' },
  LOGIN_GAGAL: { label: 'Login gagal' },
  LOGIN_DITOLAK_SESI_AKTIF: { label: 'Login ditolak: akun aktif di perangkat lain' },
  LOGIN_DIBATASI: { label: 'Login dibatasi: terlalu banyak percobaan gagal' },
  LOGIN_DITOLAK_NONAKTIF: { label: 'Login ditolak: akun tidak aktif' },
  LOGOUT: { label: 'Logout' },
  TOKEN_BENAR: { label: 'Token benar', singkat: 'Token benar' },
  TOKEN_SALAH: { label: 'Token salah', singkat: 'Token salah' },
  MASUK_UJIAN: { label: 'Masuk ujian (membuka halaman soal)', singkat: 'Masuk ujian' },
  JAWABAN_DISIMPAN: { label: 'Jawaban disimpan', singkat: 'Menjawab' },
  JAWABAN_DITOLAK_WAKTU: { label: 'Penyimpanan ditolak: melewati toleransi edit', singkat: 'Simpan ditolak (waktu)' },
  KELUAR_TAB: { label: 'Keluar dari halaman ujian', singkat: 'Keluar tab' },
  KEMBALI_TAB: { label: 'Kembali ke halaman ujian', singkat: 'Kembali ke tab' },
  SIRINE_DIBUNYIKAN: { label: 'Sirine dibunyikan', singkat: 'Sirine' },
  PRINTSCREEN_TERDETEKSI: { label: 'Tangkapan layar terdeteksi', singkat: 'Tangkapan layar' },
  KELUAR_LAYAR_PENUH: { label: 'Keluar dari layar penuh', singkat: 'Keluar layar penuh' },
  WAKE_LOCK_TIDAK_TERSEDIA: { label: 'Layar tetap menyala tidak tersedia', singkat: 'Wake Lock tdk tersedia' },
  KONEKSI_PUTUS: { label: 'Koneksi terputus', singkat: 'Koneksi putus' },
  KONEKSI_TERSAMBUNG: { label: 'Koneksi tersambung kembali', singkat: 'Tersambung lagi' },
  KUMPUL_MANUAL: { label: 'Dikumpulkan manual', singkat: 'Kumpul manual' },
  KUMPUL_OTOMATIS: { label: 'Dikumpulkan otomatis oleh sistem', singkat: 'Kumpul otomatis' },
  KUMPUL_PAKSA_ADMIN: { label: 'Dikumpulkan paksa oleh admin', singkat: 'Dipaksa kumpul' },
  RESET_LOGIN: { label: 'Sesi login direset admin/pengawas', singkat: 'Login direset' },
  TOKEN_DIUBAH: { label: 'Token diubah' },
  WAKTU_SESI_DIUBAH: { label: 'Waktu masuk awal / toleransi kumpul sesi diubah' },
  NILAI_DIUBAH: { label: 'Nilai diisi/diubah' },
  POIN_ESAI_DIUBAH: { label: 'Poin esai diisi/diubah (koreksi per nomor)' },
  SESI_DIBUAT: { label: 'Sesi dibuat' },
  SESI_DIUBAH: { label: 'Data sesi diubah (paket, kelas, batas terlambat, ruang)' },
  JAM_SESI_DIUBAH: { label: 'Jam mulai/selesai sesi diubah' },
  SESI_DIHAPUS: { label: 'Sesi dihapus' },
  SESI_DITUTUP: { label: 'Sesi ditutup' },
  PAKET_FINAL: { label: 'Paket soal difinalkan' },
  PAKET_DRAF: { label: 'Status final dibatalkan' },
  PAKET_ACAK_SOAL: { label: 'Pengaturan acak urutan soal diubah' },
  PAKET_PGK_PARSIAL: { label: 'Pengaturan skor sebagian PG kompleks diubah' },
  PAKET_FOTO_HITUNGAN: { label: 'Sakelar kumpul foto lembar hitungan diubah' },
  PAKET_DISALIN: { label: 'Paket soal disalin' },
  SOAL_DIIMPOR: { label: 'Soal diimpor dari Excel' },
  NILAI_DIKUNCI: { label: 'Nilai kelas dikunci' },
  KUNCI_NILAI_DIBUKA: { label: 'Kunci nilai dibuka' },
  PENGATURAN_DIUBAH: { label: 'Pengaturan diubah' },
  PERIODE_DIUBAH: { label: 'Periode semester ditambah/diubah/dihapus' },
  PASSWORD_DIUBAH: { label: 'Password diubah oleh pemilik akun' },
  PASSWORD_DIRESET: { label: 'Password direset admin' },
  PENGAWAS_DIATUR: { label: 'Pengawas sesi diatur' },
  ATUR_DURASI_UNGGAH: { label: 'Durasi unggah foto hitungan sesi diubah' },
  BERITA_ACARA_DISIMPAN: { label: 'Berita acara disimpan' },
  BERITA_ACARA_FINAL: { label: 'Berita acara difinalkan' },
  ADMIN_DIBUAT_SETUP: { label: 'Admin Utama pertama dibuat lewat setup' },
  MASTER_DITAMBAH: { label: 'Data master ditambah' },
  MASTER_DIUBAH: { label: 'Data master diubah' },
  MASTER_DIHAPUS: { label: 'Data master dihapus' },
  IMPOR_DATA_MASTER: { label: 'Impor data master dari Excel' },
  KENAIKAN_KELAS: { label: 'Kenaikan kelas diterapkan dari Excel' },
  PURGE_TAHUN_AJARAN: { label: 'Rincian ujian satu tahun ajaran dihapus' },
  PEMBERSIHAN_DATA: { label: 'Pembersihan data (gambar soal, sesi login, foto hitungan, atau log siswa)' },
};

/** Label lengkap per kode, dipakai lini masa log dan Excel. */
export const LABEL_LOG: Record<string, string> = Object.fromEntries(Object.entries(KODE_LOG).map(([kode, k]) => [kode, k.label]));

/** Label pendek untuk kolom Aktivitas di Pantau: label singkat, lalu label lengkap, lalu kode mentah untuk kode yang tidak dikenal. */
export function labelSingkat(kode: string) {
  const k = KODE_LOG[kode];
  return k?.singkat ?? k?.label ?? kode;
}
