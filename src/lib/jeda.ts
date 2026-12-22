// Jeda acak (jitter) untuk klien ujian, supaya ratusan perangkat di satu sesi tidak memanggil server pada detik yang
// sama: pembukaan soal di jam mulai, detak berkala, dan sinkron jam selama menunggu (WAKTU-01, WAKTU-05).
// Modul ini murni (tanpa React/DOM), jadi dipakai klien dan diuji di `tests/jeda.test.ts`.
import { MENIT_MS } from './satuanWaktu';

/** Rentang jeda dalam ms, batas bawah dan atas inklusif. */
export type RentangJeda = readonly [minMs: number, maksMs: number];

/** Ruang tunggu: setelah jam mulai tiba, tiap perangkat menunggu 0–5 detik sebelum memanggil `/mulai`. */
export const JEDA_BUKA_SOAL: RentangJeda = [0, 5_000];
/** Detak pertama setelah layar ujian terbuka ditunda 0–10 detik, tidak langsung (detak awal serentak di jam mulai). */
export const JEDA_DETAK_PERTAMA: RentangJeda = [0, 10_000];
/** Detak berikutnya tiap 9–11 detik, diacak per siklus. Di bawah ambang online Pantau (25 detik, `src/lib/pantau.ts`). */
export const JEDA_DETAK: RentangJeda = [9_000, 11_000];
/** Ruang tunggu (langkah MENUNGGU): sinkron ulang state dan jam server tiap 20–30 detik. */
export const JEDA_SINKRON_RUANG_TUNGGU: RentangJeda = [20_000, 30_000];
/** Layar "Belum dimulai": sinkron ulang jam server tiap 25–35 detik selama menunggu jam buka masuk. */
export const JEDA_SINKRON_BELUM_MULAI: RentangJeda = [25_000, 35_000];
/** Layar "Belum dimulai": pertanyaan pertama ke server setelah hitung mundur habis, disebar 0,25–1,5 detik. */
export const JEDA_PERTAMA_BELUM_MULAI: RentangJeda = [250, 1_500];
/** Layar "Belum dimulai" setelah hitung mundur habis: tanya server lagi tiap 1,5–2,5 detik sampai langkahnya berubah. */
export const JEDA_ULANG_BELUM_MULAI: RentangJeda = [1_500, 2_500];
/**
 * Sinkron berkala selama menunggu memakai rentang biasa bila sisa waktu ke jam tujuan paling lama sekian ms. Lebih awal
 * dari itu, selisih jam karena timer yang melambat belum berarti, jadi sinkron dibuat jarang (`JEDA_SINKRON_JAUH`).
 * Sinkron saat halaman kembali terlihat (`visibilitychange`) tetap berlaku kapan saja.
 */
export const SINKRON_BERKALA_SEBELUM_MS = 5 * MENIT_MS;
/**
 * Raka #10: jauh dari jam tujuan tetap sinkron tiap 50–70 detik, karena admin bisa memajukan atau memundurkan jam mulai
 * selagi siswa menunggu; tanpa ini jadwal baru baru terlihat setelah reload.
 */
export const JEDA_SINKRON_JAUH: RentangJeda = [50_000, 70_000];

/** Rentang jeda sinkron berikutnya selama menunggu, menurut sisa waktu ke jam tujuan. */
export function rentangSinkronMenunggu(sisaMs: number, dekat: RentangJeda): RentangJeda {
  return sisaMs > SINKRON_BERKALA_SEBELUM_MS ? JEDA_SINKRON_JAUH : dekat;
}

/**
 * Bilangan bulat acak dalam `[min, maks]` ms. `acak` bisa diganti di test; nilainya dijepit ke [0, 1] dan NaN
 * dianggap 0, sehingga hasilnya tidak pernah keluar dari rentang. Rentang terbalik ditukar.
 */
export function jedaAcak([a, b]: RentangJeda, acak: () => number = Math.random): number {
  const min = Math.max(0, Math.min(a, b));
  const maks = Math.max(0, a, b);
  const x = acak();
  const r = Number.isFinite(x) ? Math.min(Math.max(x, 0), 1) : 0;
  return Math.min(maks, Math.floor(min + r * (maks - min + 1)));
}

/**
 * Jalankan `tugas` berulang dengan `setTimeout` berantai: `jeda(0)` sebelum putaran pertama, `jeda(n)` sebelum putaran
 * ke-(n+1). Bila `tugas` mengembalikan Promise, putaran berikutnya baru dijadwalkan setelah Promise selesai, jadi
 * putaran tidak pernah tumpang tindih (untuk tugas yang tidak perlu ditunggu, jangan kembalikan Promise-nya).
 * Galat dari `tugas` ditelan; tugas bertanggung jawab atas galatnya sendiri.
 * Mengembalikan fungsi penghenti yang membatalkan timer yang sedang menunggu dan mencegah penjadwalan berikutnya.
 */
export function ulangiDenganJeda(tugas: () => unknown, jeda: (putaranKe: number) => number): () => void {
  let berhenti = false;
  let putaran = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const jadwalkan = () => {
    if (berhenti) return;
    timer = setTimeout(jalankan, Math.max(0, jeda(putaran++)));
  };
  const jalankan = async () => {
    timer = null;
    if (berhenti) return;
    try {
      await tugas();
    } catch {
      /* lihat dokumentasi di atas */
    }
    jadwalkan();
  };
  jadwalkan();
  return () => {
    berhenti = true;
    if (timer) clearTimeout(timer);
    timer = null;
  };
}
