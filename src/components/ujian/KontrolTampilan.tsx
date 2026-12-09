'use client';

import { AArrowDown, AArrowUp, Moon, Sun } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

/** Pilihan tampilan berlaku per perangkat (bukan per peserta), jadi satu kunci untuk semua ujian. */
const KUNCI_TAMPILAN = 'ujian-tampilan';
/** Skala teks soal & opsi dalam persen, langkah tetap 10%. */
const SKALA_MIN = 90;
const SKALA_MAKS = 150;
const SKALA_LANGKAH = 10;

export type PilihanTampilan = { skala: number; gelap: boolean };
const BAWAAN: PilihanTampilan = { skala: 100, gelap: false };

function bacaPilihan(): PilihanTampilan {
  try {
    const raw = localStorage.getItem(KUNCI_TAMPILAN);
    if (!raw) return BAWAAN;
    const data = JSON.parse(raw) as Partial<PilihanTampilan> | null;
    const skala =
      typeof data?.skala === 'number' && data.skala >= SKALA_MIN && data.skala <= SKALA_MAKS && (data.skala - SKALA_MIN) % SKALA_LANGKAH === 0
        ? data.skala
        : BAWAAN.skala;
    return { skala, gelap: data?.gelap === true };
  } catch {
    return BAWAAN;
  }
}

function simpanPilihan(p: PilihanTampilan) {
  try {
    localStorage.setItem(KUNCI_TAMPILAN, JSON.stringify(p));
  } catch {
    /* penyimpanan penuh atau diblokir: pilihan tetap berlaku sampai halaman dimuat ulang */
  }
}

// useLayoutEffect agar pilihan tersimpan diterapkan sebelum layar dilukis (tanpa kedip terang),
// tetap setelah hidrasi sehingga tidak terjadi hydration mismatch.
const useEfekTata = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Zoom teks & mode gelap layar ujian siswa, tersimpan di localStorage perangkat. */
export function useTampilanUjian() {
  const [pilihan, setPilihan] = useState<PilihanTampilan>(BAWAAN);
  useEfekTata(() => setPilihan(bacaPilihan()), []);

  const ubah = useCallback((f: (p: PilihanTampilan) => PilihanTampilan) => {
    setPilihan((lama) => {
      const baru = f(lama);
      simpanPilihan(baru);
      return baru;
    });
  }, []);

  return {
    ...pilihan,
    bisaPerbesar: pilihan.skala < SKALA_MAKS,
    bisaPerkecil: pilihan.skala > SKALA_MIN,
    perbesar: () => ubah((p) => ({ ...p, skala: Math.min(SKALA_MAKS, p.skala + SKALA_LANGKAH) })),
    perkecil: () => ubah((p) => ({ ...p, skala: Math.max(SKALA_MIN, p.skala - SKALA_LANGKAH) })),
    alihGelap: () => ubah((p) => ({ ...p, gelap: !p.gelap })),
  };
}

export type TampilanUjian = ReturnType<typeof useTampilanUjian>;

const KELAS_TOMBOL =
  'flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:border-navy hover:text-navy disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-300 disabled:hover:text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-blue-300 dark:hover:text-blue-200 dark:disabled:hover:border-slate-600 dark:disabled:hover:text-slate-100';

/** Tombol perkecil, perbesar, dan sakelar mode gelap/terang. */
export function KontrolTampilan({ t }: { t: TampilanUjian }) {
  return (
    <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Pengaturan tampilan">
      <button type="button" className={KELAS_TOMBOL} onClick={t.perkecil} disabled={!t.bisaPerkecil} aria-label={`Perkecil teks (sekarang ${t.skala}%)`} title="Perkecil teks">
        <AArrowDown className="h-5 w-5" />
      </button>
      <span className="angka hidden w-11 text-center text-xs font-semibold text-slate-600 sm:inline dark:text-slate-300" aria-hidden="true">
        {t.skala}%
      </span>
      <button type="button" className={KELAS_TOMBOL} onClick={t.perbesar} disabled={!t.bisaPerbesar} aria-label={`Perbesar teks (sekarang ${t.skala}%)`} title="Perbesar teks">
        <AArrowUp className="h-5 w-5" />
      </button>
      <button
        type="button"
        className={KELAS_TOMBOL}
        onClick={t.alihGelap}
        aria-pressed={t.gelap}
        aria-label="Mode gelap"
        title={t.gelap ? 'Matikan mode gelap' : 'Nyalakan mode gelap'}
      >
        {t.gelap ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>
    </div>
  );
}
