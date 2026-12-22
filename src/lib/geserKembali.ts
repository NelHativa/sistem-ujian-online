/**
 * Saran #8: gestur geser dari tepi layar untuk "kembali" di iPhone (Safari) membuat halaman
 * tersembunyi atau kehilangan fokus sebentar. Di layar ujian itu tampak seperti pindah aplikasi,
 * sehingga siswa mendapat pelanggaran palsu. Modul ini murni (tanpa React/DOM): hanya memutuskan
 * apakah sebuah "sembunyi" dihitung langsung, ditunda, atau dibatalkan.
 */

/** Lebar area tepi (px) tempat sentuhan dianggap gestur geser kembali/maju. */
export const TEPI_GESER_PX = 24;

/**
 * Tenggang untuk sembunyi yang terjadi selama gestur geser atau sesudah popstate dari jebakan riwayat.
 * Hanya berlaku untuk sembunyi yang dimulai saat gestur itu; sembunyi biasa langsung dihitung.
 */
export const TENGGANG_GESER_MS = 2000;

/** Jendela setelah sentuhan tepi berakhir atau popstate, saat sembunyi masih dianggap bagian dari gestur. */
export const JENDELA_GESER_MS = 1000;

/** Sentuhan di tepi kiri atau kanan layar (gestur kembali atau maju di iOS). */
export const tepiGeser = (x: number, lebarLayar: number): boolean => x <= TEPI_GESER_PX || x >= lebarLayar - TEPI_GESER_PX;

/** Sembunyi dihitung langsung (`LANGSUNG`) atau ditahan dulu (`TUNDA`) karena berasal dari gestur geser. */
export const putuskanSembunyi = ({ geserTepi, dariPopstate }: { geserTepi: boolean; dariPopstate: boolean }): 'LANGSUNG' | 'TUNDA' =>
  geserTepi || dariPopstate ? 'TUNDA' : 'LANGSUNG';

/**
 * Keputusan untuk sembunyi yang ditunda, dipanggil saat halaman kembali terlihat atau saat tenggang habis.
 * Di bawah tenggang: halaman kembali cepat, bukan pelanggaran. Sama dengan atau lebih dari tenggang: pelanggaran.
 */
export const putuskanTunda = (lamaMs: number): 'ABAIKAN' | 'PELANGGARAN' => (lamaMs >= TENGGANG_GESER_MS ? 'PELANGGARAN' : 'ABAIKAN');

/** Apakah sebuah pemicu (akhir sentuhan tepi atau popstate) masih berlaku pada saat `sekarangMs`. */
export const masihDalamJendela = (pemicuMs: number | null, sekarangMs: number): boolean =>
  pemicuMs != null && sekarangMs - pemicuMs <= JENDELA_GESER_MS;
