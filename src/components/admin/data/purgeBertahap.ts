import type { HasilKirim } from '@/components/kirimData';
import type { HasilPurge, JumlahRincian, RingkasanPurge } from '@/lib/purgeTahunAjaran';

/** Jumlah dari semua permintaan. `pesan` null bila semua sesi yang siap sudah terhapus, selain itu alasan berhentinya. */
export type HasilPurgeBertahap = { dihapus: JumlahRincian; fileGagal: string[]; pesan: string | null };

/**
 * Mengulang permintaan purge sampai tidak ada sesi siap yang tersisa, karena server membatasi lama setiap permintaan. Berhenti bila permintaan gagal,
 * atau bila satu permintaan tidak menghapus apa pun padahal masih ada sisa, supaya tidak berputar tanpa akhir.
 */
export async function purgeBertahap(kirim: () => Promise<HasilKirim<HasilPurge>>, lapor: (dihapus: JumlahRincian, sisa: RingkasanPurge) => void): Promise<HasilPurgeBertahap> {
  let dihapus: JumlahRincian = { sesi: 0, jawaban: 0, lampiran: 0, log: 0, koreksi: 0 };
  const fileGagal: string[] = [];
  for (;;) {
    const r = await kirim();
    if (!r.ok) return { dihapus, fileGagal, pesan: r.hilang ? `${r.pesan} Penghapusan mungkin sudah berjalan; tekan Hitung data untuk melihat sisanya.` : r.pesan };
    const b = r.isi.dihapus;
    dihapus = {
      sesi: dihapus.sesi + b.sesi,
      jawaban: dihapus.jawaban + b.jawaban,
      lampiran: dihapus.lampiran + b.lampiran,
      log: dihapus.log + b.log,
      koreksi: dihapus.koreksi + b.koreksi,
    };
    fileGagal.push(...r.isi.fileGagal);
    lapor(dihapus, r.isi.sisa);
    const sisa = r.isi.sisa.siap.sesi;
    if (sisa === 0) return { dihapus, fileGagal, pesan: null };
    if (b.sesi === 0) return { dihapus, fileGagal, pesan: `${sisa} sesi gagal diproses dan datanya masih utuh. Coba lagi nanti; bila tetap gagal, minta pengelola server memeriksa log.` };
  }
}
