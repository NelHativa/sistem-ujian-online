// Turunan waktu di layar ujian siswa (P3-52): fase lokal, kunci layar, tingkat warna timer, dan jadwal detak saat ditutup.
// Modul murni tanpa React, alias `@/`, maupun prisma, sehingga bisa diuji langsung oleh vitest.
// Keputusan akhir tetap di server (`src/lib/waktu.ts`); nilai di sini hanya untuk tampilan dan penahan di perangkat.

import { jam } from './format';
import { sedangTerkunci } from './kunciLayar';
import { MENIT_MS } from './satuanWaktu';

/** Jadwal sesi dari server (ISO). */
export type WaktuUjian = { mulai: string; selesai: string; batasEdit: string; batasKumpul: string };
export type FaseLokal = 'BERLANGSUNG' | 'TOLERANSI_EDIT' | 'TOLERANSI_KUMPUL' | 'DITUTUP';
/** Tingkat warna timer di header: normal (navy), waspada (kuning, ≤ 10 menit), kritis (merah, ≤ 5 menit atau lewat jam selesai). */
export type TingkatTimer = 'NORMAL' | 'WASPADA' | 'KRITIS';

/** Sisa waktu yang membuat timer berwarna merah. */
export const BATAS_KRITIS_MS = 5 * MENIT_MS;
/** Sisa waktu yang membuat timer berwarna kuning. */
export const BATAS_WASPADA_MS = 10 * MENIT_MS;

export function hitungFase(w: WaktuUjian, now: number): FaseLokal {
  if (now < Date.parse(w.selesai)) return 'BERLANGSUNG';
  if (now < Date.parse(w.batasEdit)) return 'TOLERANSI_EDIT';
  if (now < Date.parse(w.batasKumpul)) return 'TOLERANSI_KUMPUL';
  return 'DITUTUP';
}

/** Setelah waktu ditutup tidak ada yang bisa dijawab lagi; lapisan kunci tidak boleh menutupi layar "Waktu berakhir" (Jo #4). */
export function terkunciDiFase(fase: FaseLokal, kunciSampai: number | null, now: number) {
  return fase !== 'DITUTUP' && sedangTerkunci(kunciSampai, now);
}

/** Jawaban boleh diubah di perangkat hanya saat berlangsung atau toleransi edit, dan tidak sedang terkunci. */
export function bisaUbahJawaban(fase: FaseLokal, terkunci: boolean) {
  return (fase === 'BERLANGSUNG' || fase === 'TOLERANSI_EDIT') && !terkunci;
}

export function tingkatTimer(fase: FaseLokal, sisaSelesaiMs: number): TingkatTimer {
  if (fase !== 'BERLANGSUNG' || sisaSelesaiMs <= BATAS_KRITIS_MS) return 'KRITIS';
  if (sisaSelesaiMs <= BATAS_WASPADA_MS) return 'WASPADA';
  return 'NORMAL';
}

/** Jam (ms) yang dihitung mundur oleh timer header pada fase tertentu. */
export function batasHitungMundur(fase: FaseLokal, w: WaktuUjian) {
  if (fase === 'BERLANGSUNG') return Date.parse(w.selesai);
  if (fase === 'TOLERANSI_EDIT') return Date.parse(w.batasEdit);
  return Date.parse(w.batasKumpul);
}

export type KeadaanLayar = { fase: FaseLokal; terkunci: boolean; tingkat: TingkatTimer };

/**
 * P3-52: semua nilai turunan jam yang memengaruhi tampilan besar layar ujian. Hanya berisi nilai primitif yang jarang
 * berubah, sehingga React tidak merender ulang `LayarUjian` bila hasilnya sama dengan tik sebelumnya.
 */
export function keadaanLayar(w: WaktuUjian, kunciSampai: number | null, now: number): KeadaanLayar {
  const fase = hitungFase(w, now);
  return {
    fase,
    terkunci: terkunciDiFase(fase, kunciSampai, now),
    tingkat: tingkatTimer(fase, Date.parse(w.selesai) - now),
  };
}

export function samaWaktu(a: WaktuUjian, b: WaktuUjian) {
  return a.mulai === b.mulai && a.selesai === b.selesai && a.batasEdit === b.batasEdit && a.batasKumpul === b.batasKumpul;
}

/**
 * Jawaban yang ditampilkan setelah layar ujian dibuka ulang (reload). Antrean yang belum terkirim hanya dipulihkan ke tampilan selama jawaban masih boleh
 * diubah; setelah itu jawaban tersebut belum tersimpan di server, jadi tampilan memakai jawaban server dan `tertahan` dihitung untuk pemberitahuan.
 * Antrean tetap disimpan di perangkat dan dikirim bila jam selesai diperpanjang (Raka #10).
 */
export function gabungTertunda<T>(jawaban: Record<string, T>, tertunda: Record<string, T>, fase: FaseLokal) {
  const boleh = fase === 'BERLANGSUNG' || fase === 'TOLERANSI_EDIT';
  return boleh ? { jawaban: { ...jawaban, ...tertunda }, tertahan: 0 } : { jawaban, tertahan: Object.keys(tertunda).length };
}

/** Pemberitahuan di layar ujian bila admin mengubah jam selesai selagi siswa mengerjakan (Raka #10), atau null bila jam selesai tetap. */
export function pesanJamDiubah(lama: WaktuUjian, baru: WaktuUjian): string | null {
  const selisih = Math.round((Date.parse(baru.selesai) - Date.parse(lama.selesai)) / MENIT_MS);
  if (!selisih) return null;
  return `Jam selesai ujian diubah menjadi pukul ${jam(baru.selesai)} WIB (${selisih > 0 ? 'diperpanjang' : 'dimajukan'} ${Math.abs(selisih)} menit).`;
}

/** Jeda detak ulang pertama setelah waktu ditutup; berlipat dua tiap percobaan sampai JEDA_DETAK_DITUTUP_MAKS_MS. */
export const JEDA_DETAK_DITUTUP_AWAL_MS = 2_000;
export const JEDA_DETAK_DITUTUP_MAKS_MS = 8_000;
/** Jitter acak [0, nilai ini) agar ratusan perangkat yang ditutup bersamaan tidak mengirim detak serentak. */
export const JITTER_DETAK_DITUTUP_MS = 1_000;

/**
 * P3-52: jeda sebelum detak ulang ke-`percobaanKe` (mulai 1) saat fase DITUTUP: 2 s, 4 s, 8 s, lalu tetap 8 s,
 * ditambah jitter 0–1 s. Detak pertama dikirim langsung saat masuk DITUTUP, di luar jadwal ini.
 */
export function jedaDetakDitutup(percobaanKe: number, acak: () => number = Math.random) {
  const pangkat = Math.max(0, Math.floor(percobaanKe) - 1);
  const dasar = Math.min(JEDA_DETAK_DITUTUP_AWAL_MS * 2 ** Math.min(pangkat, 10), JEDA_DETAK_DITUTUP_MAKS_MS);
  const x = acak();
  const r = Number.isFinite(x) ? Math.min(Math.max(x, 0), 1) : 0;
  return dasar + Math.min(Math.floor(r * JITTER_DETAK_DITUTUP_MS), JITTER_DETAK_DITUTUP_MS - 1);
}
