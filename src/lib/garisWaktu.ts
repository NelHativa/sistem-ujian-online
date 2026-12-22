// Garis waktu sesi di panel Pantau: jam-jam penting dan seberapa jauh waktu sudah berjalan.
// Modul murni dan hanya untuk tampilan. Jadwal dan fase berasal dari server (`src/lib/waktu.ts`).

/** Jadwal sesi dari respons pantau (ISO). */
export type JadwalSesi = { bukaMasuk: string; mulai: string; selesai: string; batasEdit: string; batasKumpul: string };
export type TitikWaktu = {
  kunci: 'RUANG_TUNGGU' | 'MULAI' | 'SELESAI' | 'DIKUNCI' | 'PAKSA_KUMPUL';
  label: string;
  waktu: string;
  lewat: boolean;
  /** Bagian ruas menuju titik berikutnya yang sudah berjalan (0–1). Titik terakhir tidak punya ruas, jadi selalu 0. */
  isi: number;
};

/**
 * Menyusun titik jam sesi untuk `now` (jam server, ms). Dua batas pada jam yang sama hanya ditampilkan sekali: tanpa masuk
 * lebih awal tidak ada titik ruang tunggu, dan titik "Jawaban dikunci" hilang bila toleransi edit 0 atau sama dengan
 * toleransi kumpul. Setelah sesi ditutup, seluruh garis terisi.
 */
export function susunGarisWaktu(j: JadwalSesi, now: number, ditutup: boolean): TitikWaktu[] {
  const ms = (iso: string) => Date.parse(iso);
  const dikunciSendiri = ms(j.batasEdit) > ms(j.selesai) && ms(j.batasEdit) < ms(j.batasKumpul);
  const titik: Pick<TitikWaktu, 'kunci' | 'label' | 'waktu'>[] = [
    ...(ms(j.bukaMasuk) < ms(j.mulai) ? [{ kunci: 'RUANG_TUNGGU' as const, label: 'Ruang tunggu', waktu: j.bukaMasuk }] : []),
    { kunci: 'MULAI', label: 'Mulai', waktu: j.mulai },
    { kunci: 'SELESAI', label: 'Selesai', waktu: j.selesai },
    ...(dikunciSendiri ? [{ kunci: 'DIKUNCI' as const, label: 'Jawaban dikunci', waktu: j.batasEdit }] : []),
    { kunci: 'PAKSA_KUMPUL', label: 'Paksa kumpul', waktu: j.batasKumpul },
  ];
  return titik.map((t, i) => {
    const awal = ms(t.waktu);
    const berikut = titik[i + 1];
    const bagian = berikut ? Math.min(1, Math.max(0, (now - awal) / (ms(berikut.waktu) - awal))) : 0;
    return { ...t, lewat: ditutup || now >= awal, isi: berikut && ditutup ? 1 : bagian };
  });
}
