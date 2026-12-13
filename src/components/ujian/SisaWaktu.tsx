'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { formatSisa, jamServerSekarang, jamTerakhir, langgananJam } from '@/lib/jamServer';

/** Selang tik jam layar ujian. Transisi fase dan berakhirnya kunci terdeteksi paling lambat selama ini (P3-52). */
export const INTERVAL_JAM_MS = 250;

/**
 * P3-52: jam server yang diperbarui setiap `intervalMs`. Hanya komponen yang memanggil hook ini yang dirender ulang
 * tiap tik; semua pemakai dengan interval yang sama berbagi satu `setInterval` dan berganti angka bersamaan.
 */
export function useJamServer(intervalMs = INTERVAL_JAM_MS) {
  const langganan = useCallback((f: () => void) => langgananJam(intervalMs, f), [intervalMs]);
  const ambil = useCallback(() => jamTerakhir(intervalMs), [intervalMs]);
  // Saat render di server, jangan menyimpan detik bersama di memori proses; cukup jam saat itu.
  return useSyncExternalStore(langganan, ambil, jamServerSekarang);
}

/** Teks hitung mundur `formatSisa(sampai - jam server)` yang dirender ulang sendiri tiap tik (P3-52). */
export function SisaWaktu({ sampai }: { sampai: number }) {
  const now = useJamServer();
  return <>{formatSisa(sampai - now)}</>;
}
