import { jam, tanggalJam, tanggalPendek } from './format';

/** Paling banyak titik dalam satu garis; sesi di luar itu hanya dihitung. */
const MAKS_TITIK = 5;

export type SesiGaris = { id: number; mulai: Date; ditutupAt: Date | null };

export type TitikSesi = {
  id: number;
  hari: string;
  /** Nama bulan pendek, hanya di titik terakhir dari deretan bulan yang sama. */
  bulan: string | null;
  jam: string;
  terdekat: boolean;
  selesai: boolean;
  /** Tanggal dan jam lengkap untuk tooltip dan pembaca layar. */
  keterangan: string;
};

/**
 * Garis titik sesi satu paket di beranda guru, berurutan menurut jam mulai. Sesi terdekat adalah sesi pertama yang belum ditutup,
 * atau sesi terakhir bila semuanya sudah ditutup. Garis dimulai dari sesi terdekat bila sesinya lebih banyak dari MAKS_TITIK.
 */
export function susunGarisSesi(sesi: SesiGaris[]): { sebelum: number; titik: TitikSesi[]; sesudah: number } {
  const urut = [...sesi].sort((a, b) => a.mulai.getTime() - b.mulai.getTime());
  const belumDitutup = urut.findIndex((s) => s.ditutupAt === null);
  const terdekat = belumDitutup === -1 ? urut.length - 1 : belumDitutup;
  const awal = Math.max(0, Math.min(terdekat, urut.length - MAKS_TITIK));
  const tampil = urut.slice(awal, awal + MAKS_TITIK);
  const tanggal = tampil.map((s) => tanggalPendek(s.mulai).split(' '));
  return {
    sebelum: awal,
    titik: tampil.map((s, i) => {
      const [hari, bulan, tahun] = tanggal[i];
      const berikut = tanggal[i + 1];
      const selesai = s.ditutupAt !== null;
      return {
        id: s.id,
        hari,
        bulan: berikut && berikut[1] === bulan && berikut[2] === tahun ? null : bulan,
        jam: jam(s.mulai),
        terdekat: awal + i === terdekat,
        selesai,
        keterangan: `${tanggalJam(s.mulai)}${selesai ? ', selesai' : ''}`,
      };
    }),
    sesudah: urut.length - awal - tampil.length,
  };
}
