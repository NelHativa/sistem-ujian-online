// Polling yang berhenti saat tab tersembunyi (Raka #17): dashboard Pantau yang ditinggal di tab latar tidak terus membebani server.
// Murni, tanpa React, agar bisa diuji dengan dokumen tiruan.

type DokumenTampak = Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>;

/**
 * Memuat sekali segera, lalu tiap `intervalMs` selama tab tampak. Saat tab tersembunyi interval dihentikan, dan saat tab tampak lagi
 * data langsung dimuat ulang sebelum interval berjalan lagi. Mengembalikan fungsi penghenti (untuk cleanup useEffect).
 */
export function pollingSaatTampak(muat: () => void, intervalMs: number, dok: DokumenTampak = document): () => void {
  let id: ReturnType<typeof setInterval> | null = null;
  const henti = () => {
    if (id != null) clearInterval(id);
    id = null;
  };
  const ubah = () => {
    if (dok.hidden) return henti();
    if (id != null) return;
    muat();
    id = setInterval(muat, intervalMs);
  };
  if (dok.hidden) muat();
  else ubah();
  dok.addEventListener('visibilitychange', ubah);
  return () => {
    henti();
    dok.removeEventListener('visibilitychange', ubah);
  };
}
