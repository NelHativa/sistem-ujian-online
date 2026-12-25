'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { sisaTinggi } from '@/lib/sisaTinggi';

/**
 * Kartu samping dengan scroll sendiri di laptop (Saran #9): isi utama digulir bersama halaman, kartu ini diam di samping.
 * Tingginya mengikuti sisa layar di bawah posisinya, jadi bagian bawahnya terjangkau sejak di puncak halaman.
 * Di layar sempit (di bawah `lg`) kartu ini biasa saja, tanpa batas tinggi.
 */
export function KolomRingkasan({ children }: { children: React.ReactNode }) {
  const kartu = useRef<HTMLDivElement>(null);

  function ukur() {
    const k = kartu.current;
    if (!k) return;
    k.style.setProperty('--sisa-tinggi', `${sisaTinggi(window.innerHeight, k.getBoundingClientRect().top)}px`);
    // Hanya bila isinya melebihi kartu. Bila muat, roda mouse di atas kartu harus tetap menggulir halaman.
    k.style.overscrollBehaviorY = k.scrollHeight > k.clientHeight ? 'contain' : 'auto';
  }

  // Setiap render: pesan galat di atas kartu bisa muncul atau hilang tanpa ada scroll.
  useLayoutEffect(ukur);
  useEffect(() => {
    window.addEventListener('scroll', ukur, { passive: true });
    window.addEventListener('resize', ukur);
    return () => {
      window.removeEventListener('scroll', ukur);
      window.removeEventListener('resize', ukur);
    };
  }, []);

  return (
    <div ref={kartu} className="kartu p-4 lg:sticky lg:top-4 lg:max-h-[var(--sisa-tinggi,calc(100dvh-15.75rem))] lg:overflow-y-auto lg:[scrollbar-width:thin]">
      {children}
    </div>
  );
}
