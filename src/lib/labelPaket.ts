/** Paket di daftar pilihan form sesi (Buat sesi, Ubah sesi, Jadwal massal). */
export type PaketPilihan = { id: number; judul: string; guru: string; status: string; soal: number };

/**
 * Teks pilihan paket per id: "judul - guru" (Saran #11). Status dan jumlah soal hanya ditambahkan pada paket yang judul dan gurunya
 * sama persis, karena tanpa itu admin tidak bisa membedakannya. Paket Draf tetap diperingatkan di form dan saat jadwal diperiksa.
 */
export function labelPaket(paket: PaketPilihan[]): Map<number, string> {
  const dasar = (p: PaketPilihan) => `${p.judul} - ${p.guru}`;
  const jumlah = new Map<string, number>();
  for (const p of paket) jumlah.set(dasar(p), (jumlah.get(dasar(p)) ?? 0) + 1);
  return new Map(
    paket.map((p) => {
      const kembar = (jumlah.get(dasar(p)) ?? 0) > 1;
      return [p.id, kembar ? `${dasar(p)} (${p.status === 'FINAL' ? 'Final' : 'Draf'}, ${p.soal} soal)` : dasar(p)];
    }),
  );
}
