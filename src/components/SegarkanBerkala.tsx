'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { JEDA_SINKRON_JAUH, jedaAcak, ulangiDenganJeda } from '@/lib/jeda';

/**
 * Memuat ulang data halaman server tiap 50–70 detik selama halaman terlihat, tanpa reload penuh. Dipakai beranda siswa supaya jadwal ujian
 * yang diubah atau dihapus admin (Raka #10, #11) ikut terlihat.
 */
export function SegarkanBerkala() {
  const router = useRouter();
  useEffect(
    () =>
      ulangiDenganJeda(
        () => {
          if (document.visibilityState === 'visible') router.refresh();
        },
        () => jedaAcak(JEDA_SINKRON_JAUH),
      ),
    [router],
  );
  return null;
}
