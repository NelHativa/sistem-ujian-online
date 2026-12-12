'use client';

// Jam server di perangkat: memakai performance.now() (monoton) sehingga mengubah jam HP tidak berpengaruh (WAKTU-01).
let basisServer = 0;
let basisPerf = 0;
let siap = false;

export function sinkronJam(serverNowIso: string, rttMs = 0) {
  basisServer = new Date(serverNowIso).getTime() + rttMs / 2;
  basisPerf = performance.now();
  siap = true;
}

export function jamServerSekarang() {
  if (!siap) return Date.now();
  return basisServer + (performance.now() - basisPerf);
}

// ---------- Detik bersama (P3-52) ----------
// Satu interval untuk semua komponen yang menampilkan atau memantau jam di layar ujian, supaya semua hitung mundur
// berganti angka pada tik yang sama dan React menggabungkan pembaruannya dalam satu render.

type DetikBersama = { nilai: number; pendengar: Set<() => void>; id: ReturnType<typeof setInterval> | null };
const detikBersama = new Map<number, DetikBersama>();

function ambilDetik(intervalMs: number) {
  let d = detikBersama.get(intervalMs);
  if (!d) {
    d = { nilai: jamServerSekarang(), pendengar: new Set(), id: null };
    detikBersama.set(intervalMs, d);
  }
  return d;
}

/** Jam server pada tik terakhir interval `intervalMs` (stabil di antara tik, aman untuk `useSyncExternalStore`). */
export function jamTerakhir(intervalMs: number) {
  return ambilDetik(intervalMs).nilai;
}

/**
 * Daftarkan pendengar yang dipanggil setiap `intervalMs`. Interval dimulai saat pendengar pertama mendaftar dan
 * dihentikan saat pendengar terakhir pergi. Mengembalikan fungsi untuk berhenti berlangganan.
 */
export function langgananJam(intervalMs: number, pendengar: () => void) {
  const d = ambilDetik(intervalMs);
  d.pendengar.add(pendengar);
  if (d.id == null) {
    d.nilai = jamServerSekarang();
    d.id = setInterval(() => {
      d.nilai = jamServerSekarang();
      d.pendengar.forEach((f) => f());
    }, intervalMs);
  }
  return () => {
    d.pendengar.delete(pendengar);
    if (d.pendengar.size > 0) return;
    if (d.id != null) clearInterval(d.id);
    d.id = null;
    // Dibuang agar pemasangan berikutnya mulai dari jam segar, bukan nilai lama.
    if (detikBersama.get(intervalMs) === d) detikBersama.delete(intervalMs);
  };
}

export function formatSisa(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const j = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const d = s % 60;
  const dd = (n: number) => String(n).padStart(2, '0');
  return j > 0 ? `${j}:${dd(m)}:${dd(d)}` : `${dd(m)}:${dd(d)}`;
}
