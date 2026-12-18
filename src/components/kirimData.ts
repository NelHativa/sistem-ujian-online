/** Pesan bila permintaan tidak sampai ke server atau balasannya bukan JSON. */
const PESAN_JARINGAN = 'Tidak dapat terhubung ke server. Periksa koneksi, lalu coba lagi.';
const PESAN_GAGAL = 'Permintaan gagal. Coba lagi.';
const PESAN_BALASAN_ANEH = 'Balasan server tidak dikenali (bukan JSON). Muat ulang halaman, lalu periksa apakah perubahan Anda sudah tersimpan sebelum mengulang.';

/** `hilang`: jawaban server tidak sampai atau tidak terbaca, jadi perubahan mungkin sudah tersimpan. `isi`: badan balasan galat bila berupa JSON (mis. rincian per baris). */
export type HasilKirim<T> = { ok: true; isi: T } | { ok: false; pesan: string; hilang?: true; isi?: unknown };

/**
 * Mengirim permintaan JSON (atau FormData untuk unggahan) dari komponen klien tanpa pernah melempar (P3-06, P3-18): jaringan putus dan balasan yang bukan JSON
 * menjadi pesan, sehingga tombol tidak macet di status "memproses". Balasan sukses yang bukan JSON dianggap gagal dengan pesan yang jelas, karena semua route yang dipanggil komponen membalas JSON.
 */
export async function kirimJson<T = Record<string, unknown>>(url: string, metode: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', isi?: unknown): Promise<HasilKirim<T>> {
  try {
    const form = isi instanceof FormData;
    const r = await fetch(url, {
      method: metode,
      headers: isi === undefined || form ? undefined : { 'Content-Type': 'application/json' },
      body: isi === undefined ? undefined : form ? isi : JSON.stringify(isi),
    });
    const j: unknown = await r.json().catch(() => null);
    if (r.ok) return j === null ? { ok: false, pesan: PESAN_BALASAN_ANEH, hilang: true } : { ok: true, isi: j as T };
    const pesan = typeof j === 'object' && j !== null && 'pesan' in j && typeof j.pesan === 'string' ? j.pesan : PESAN_GAGAL;
    return { ok: false, pesan, isi: j ?? undefined };
  } catch {
    return { ok: false, pesan: PESAN_JARINGAN, hilang: true };
  }
}

/** Seperti kirimJson, untuk form yang hanya butuh tahu berhasil atau tidak: null bila berhasil, atau pesan galat untuk ditampilkan. */
export async function kirimData(url: string, metode: 'POST' | 'PUT' | 'PATCH' | 'DELETE', isi?: unknown): Promise<string | null> {
  const r = await kirimJson(url, metode, isi);
  return r.ok ? null : r.pesan;
}
