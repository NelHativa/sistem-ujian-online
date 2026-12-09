/** Mengirim permintaan ke API data master. Mengembalikan null bila berhasil, atau pesan galat untuk ditampilkan. */
export async function kirimData(url: string, metode: 'POST' | 'PATCH' | 'DELETE', isi?: Record<string, string | boolean>): Promise<string | null> {
  try {
    const r = await fetch(url, {
      method: metode,
      headers: isi ? { 'Content-Type': 'application/json' } : undefined,
      body: isi ? JSON.stringify(isi) : undefined,
    });
    if (r.ok) return null;
    const j: { pesan?: string } = await r.json().catch(() => ({}));
    return j.pesan ?? 'Permintaan gagal. Coba lagi.';
  } catch {
    return 'Tidak dapat terhubung ke server. Periksa koneksi, lalu coba lagi.';
  }
}
