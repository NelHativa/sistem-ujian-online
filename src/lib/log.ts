import type { Prisma } from '@prisma/client';
import { prisma } from './db';
import { ringkasPerangkat } from './perangkat';

export type KonteksReq = { ip: string | null; ua: string | null };

export function konteksDari(req: Request): KonteksReq {
  const h = req.headers;
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip') ?? null;
  return { ip, ua: h.get('user-agent') };
}

export type ArgumenLog = {
  kode: string;
  aktorTipe: 'SISWA' | 'GURU' | 'ADMIN' | 'SISTEM' | 'ANONIM';
  aktorId?: string | number | null;
  pesertaId?: number | null;
  sesiId?: number | null;
  data?: Prisma.InputJsonObject;
  ctx?: KonteksReq;
  waktu?: Date;
};

/** Bentuk baris log, siap untuk `create` atau `createMany` (mis. di dalam transaksi). */
export function dataLog(args: ArgumenLog): Prisma.LogAktivitasCreateManyInput {
  return {
    kode: args.kode,
    aktorTipe: args.aktorTipe,
    aktorId: args.aktorId != null ? String(args.aktorId) : null,
    pesertaId: args.pesertaId ?? null,
    sesiId: args.sesiId ?? null,
    data: args.data ?? {},
    ip: args.ctx?.ip ?? null,
    perangkat: args.ctx?.ua ? ringkasPerangkat(args.ctx.ua) : null,
    ...(args.waktu ? { waktu: args.waktu } : {}),
  };
}

export async function catatLog(args: ArgumenLog) {
  await prisma.logAktivitas.create({ data: dataLog(args) });
}

export const LABEL_LOG: Record<string, string> = {
  LOGIN_BERHASIL: 'Login berhasil',
  LOGIN_GAGAL: 'Login gagal',
  LOGIN_DITOLAK_SESI_AKTIF: 'Login ditolak: akun aktif di perangkat lain',
  LOGIN_DIBATASI: 'Login dibatasi: terlalu banyak percobaan gagal',
  LOGIN_DITOLAK_NONAKTIF: 'Login ditolak: akun tidak aktif',
  LOGOUT: 'Logout',
  TOKEN_BENAR: 'Token benar',
  TOKEN_SALAH: 'Token salah',
  MASUK_UJIAN: 'Masuk ujian (membuka halaman soal)',
  JAWABAN_DISIMPAN: 'Jawaban disimpan',
  JAWABAN_DITOLAK_WAKTU: 'Penyimpanan ditolak: melewati toleransi edit',
  KELUAR_TAB: 'Keluar dari halaman ujian',
  KEMBALI_TAB: 'Kembali ke halaman ujian',
  SIRINE_DIBUNYIKAN: 'Sirine dibunyikan',
  PRINTSCREEN_TERDETEKSI: 'Tangkapan layar terdeteksi',
  KELUAR_LAYAR_PENUH: 'Keluar dari layar penuh',
  WAKE_LOCK_TIDAK_TERSEDIA: 'Layar tetap menyala tidak tersedia',
  KONEKSI_PUTUS: 'Koneksi terputus',
  KONEKSI_TERSAMBUNG: 'Koneksi tersambung kembali',
  KUMPUL_MANUAL: 'Dikumpulkan manual',
  KUMPUL_OTOMATIS: 'Dikumpulkan otomatis oleh sistem',
  KUMPUL_PAKSA_ADMIN: 'Dikumpulkan paksa oleh admin',
  RESET_LOGIN: 'Sesi login direset admin/pengawas',
  TOKEN_DIUBAH: 'Token diubah',
  WAKTU_SESI_DIUBAH: 'Waktu masuk awal / toleransi kumpul sesi diubah',
  NILAI_DIUBAH: 'Nilai diisi/diubah',
  POIN_ESAI_DIUBAH: 'Poin esai diisi/diubah (koreksi per nomor)',
  SESI_DIBUAT: 'Sesi dibuat',
  SESI_DITUTUP: 'Sesi ditutup',
  PAKET_FINAL: 'Paket soal difinalkan',
  PAKET_DRAF: 'Status final dibatalkan',
  PAKET_ACAK_SOAL: 'Pengaturan acak urutan soal diubah',
  PAKET_PGK_PARSIAL: 'Pengaturan skor sebagian PG kompleks diubah',
  PAKET_DISALIN: 'Paket soal disalin',
  SOAL_DIIMPOR: 'Soal diimpor dari Excel',
  NILAI_DIKUNCI: 'Nilai kelas dikunci',
  KUNCI_NILAI_DIBUKA: 'Kunci nilai dibuka',
  PENGATURAN_DIUBAH: 'Pengaturan diubah',
  PASSWORD_DIUBAH: 'Password diubah oleh pemilik akun',
  PASSWORD_DIRESET: 'Password direset admin ke tanggal lahir',
  PENGAWAS_DIATUR: 'Pengawas sesi diatur',
  ATUR_DURASI_UNGGAH: 'Durasi unggah foto hitungan sesi diubah',
  BERITA_ACARA_DISIMPAN: 'Berita acara disimpan',
  BERITA_ACARA_FINAL: 'Berita acara difinalkan',
  ADMIN_DIBUAT_SETUP: 'Admin Utama pertama dibuat lewat setup',
  MASTER_DITAMBAH: 'Data master ditambah',
  MASTER_DIUBAH: 'Data master diubah',
  MASTER_DIHAPUS: 'Data master dihapus',
  IMPOR_DATA_MASTER: 'Impor data master dari Excel',
};

/**
 * Hanya pindah tab/aplikasi yang pelanggaran (Jo #4/#5). Sirine dan kunci layar adalah akibat dari KELUAR_TAB yang sama,
 * jadi tidak masuk sini: bila masuk, satu kejadian terhitung dua kali.
 */
export const KODE_PELANGGARAN = new Set(['KELUAR_TAB']);

/** Kode lama dari sebelum versi full. Tetap tampil di lini masa, tetapi bukan pelanggaran. */
export const KODE_CATATAN_LAMA = new Set(['PRINTSCREEN_TERDETEKSI', 'KELUAR_LAYAR_PENUH']);
