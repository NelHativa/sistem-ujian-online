/** Jarak kartu yang menempel dari tepi atas layar (`top-4`). */
const JARAK_ATAS = 16;
/** Jarak dari tepi bawah layar, sama dengan padding bawah halaman (`py-6`), supaya kartu tidak menambah tinggi halaman. */
const JARAK_BAWAH = 24;
/** Di jendela yang sangat pendek kartu tetap setinggi ini; sisanya dijangkau dengan menggulir halaman. */
const TINGGI_MIN = 240;

/** Tinggi maksimal (px) kartu samping yang tepi atasnya ada di `atas`, supaya tepi bawahnya tetap di dalam layar (Saran #9). */
export function sisaTinggi(tinggiLayar: number, atas: number) {
  return Math.max(TINGGI_MIN, tinggiLayar - Math.max(atas, JARAK_ATAS) - JARAK_BAWAH);
}
