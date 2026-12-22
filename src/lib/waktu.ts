// Aturan waktu ujian (PRD 5.6). Seluruh keputusan memakai jam server.
import { MENIT_MS } from './satuanWaktu';

export type FaseSesi = 'BELUM_MULAI' | 'BERLANGSUNG' | 'TOLERANSI_EDIT' | 'TOLERANSI_KUMPUL' | 'DITUTUP';

export type Toleransi = { toleransiEditMenit: number; toleransiKumpulMenit: number };

/**
 * WAKTU-05: toleransi kumpul diatur per sesi, toleransi edit tetap global
 * dan tidak boleh melebihi toleransi kumpul sesi.
 */
export function toleransiSesi(sesi: { toleransiKumpulMenit: number }, global: { toleransiEditMenit: number }): Toleransi {
  return {
    toleransiEditMenit: Math.min(global.toleransiEditMenit, sesi.toleransiKumpulMenit),
    toleransiKumpulMenit: sesi.toleransiKumpulMenit,
  };
}

/** WAKTU-05: awal ruang tunggu (token & konfirmasi) sebelum jam mulai. Soal tetap terbuka tepat pada jam mulai. */
export function bukaMasuk(sesi: { mulai: Date; masukAwalMenit: number }) {
  return new Date(sesi.mulai.getTime() - sesi.masukAwalMenit * MENIT_MS);
}

export function batasEdit(selesai: Date, t: Toleransi) {
  return new Date(selesai.getTime() + t.toleransiEditMenit * MENIT_MS);
}

export function batasKumpul(selesai: Date, t: Pick<Toleransi, 'toleransiKumpulMenit'>) {
  return new Date(selesai.getTime() + t.toleransiKumpulMenit * MENIT_MS);
}

/**
 * WAKTU-03: sesi dengan selesai pada atau sebelum batas ini sudah lewat toleransi kumpul pada saat `now`,
 * sehingga penjadwal boleh menutupnya. Sama dengan `batasKumpul(selesai, t) <= now`.
 */
export function batasSelesaiUntukTutup(now: Date, t: Toleransi) {
  return new Date(now.getTime() - t.toleransiKumpulMenit * MENIT_MS);
}

export function faseSesi(
  sesi: { mulai: Date; selesai: Date; ditutupAt?: Date | null },
  t: Toleransi,
  now = new Date(),
): FaseSesi {
  if (sesi.ditutupAt) return 'DITUTUP';
  const n = now.getTime();
  if (n < sesi.mulai.getTime()) return 'BELUM_MULAI';
  if (n < sesi.selesai.getTime()) return 'BERLANGSUNG';
  if (n < batasEdit(sesi.selesai, t).getTime()) return 'TOLERANSI_EDIT';
  if (n < batasKumpul(sesi.selesai, t).getTime()) return 'TOLERANSI_KUMPUL';
  return 'DITUTUP';
}

export function bolehUbahJawaban(f: FaseSesi) {
  return f === 'BERLANGSUNG' || f === 'TOLERANSI_EDIT';
}

export function bolehKumpul(f: FaseSesi) {
  return f === 'BERLANGSUNG' || f === 'TOLERANSI_EDIT' || f === 'TOLERANSI_KUMPUL';
}

export const LABEL_FASE: Record<FaseSesi, string> = {
  BELUM_MULAI: 'Belum dimulai',
  BERLANGSUNG: 'Berlangsung',
  TOLERANSI_EDIT: 'Toleransi edit',
  TOLERANSI_KUMPUL: 'Toleransi kumpul',
  DITUTUP: 'Selesai',
};

/**
 * Status kehadiran saat siswa pertama kali membuka halaman soal (ABS-01..03).
 * ABS-01 (Konsep Jo 15 Des 2026): siswa yang sudah memasukkan token di ruang tunggu pada atau sebelum jam mulai
 * (`masukRuangTungguAt`) tetap HADIR, walaupun permintaan mulai baru tiba beberapa detik setelah jam mulai
 * (mis. dengan `batasTerlambatMenit = 0`). Tanpa ruang tunggu, aturan lama: HADIR bila masuk paling lambat mulai + batas.
 */
export function statusKehadiran(mulai: Date, batasTerlambatMenit: number, masuk: Date, masukRuangTungguAt?: Date | null) {
  if (masukRuangTungguAt && masukRuangTungguAt.getTime() <= mulai.getTime()) return 'HADIR';
  return masuk.getTime() <= mulai.getTime() + batasTerlambatMenit * MENIT_MS ? 'HADIR' : 'TERLAMBAT';
}
