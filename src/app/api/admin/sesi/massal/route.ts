import { NextResponse } from 'next/server';
import { aksesAdmin } from '@/lib/adminApi';
import { prisma } from '@/lib/db';
import { GalatApi, bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { konteksDari } from '@/lib/log';
import { PILIHAN_TX_MASSAL, KUNCI_SIMPAN_MASSAL, bacaBarisMassal, bentrokBaris, pratinjauMassal, sidikPeringatan } from '@/lib/sesiMassal';
import { buatSesiReguler, siswaAktifTerkunci, type IsianReguler } from '@/lib/sesiAdmin';
import { getPengaturan } from '@/lib/settings';

type Gagal = { gagal: { status: number; isi: object }; ids?: undefined };

/**
 * Jadwal massal (Raka #11). `simpan: false` hanya memeriksa dan mengembalikan kesalahan serta peringatan per baris.
 * `simpan: true` membuat semua sesi dalam satu transaksi (semua-atau-tidak). Peringatan bentrok tidak menghalangi, tetapi simpan baru berjalan bila
 * `peringatanDiperiksa: true` dan `sidikPeringatan` yang sama dengan peringatan terhitung ulang. Peringatan dan jadwal ganda dihitung ulang di dalam transaksi; isian klien tidak dipercaya.
 */
export async function POST(req: Request) {
  try {
    const { admin, grupIds } = await aksesAdmin();
    const b = await bacaBodyJson(req);
    const mentah = bacaBarisMassal(b.baris);
    const pengaturan = await getPengaturan();
    const { hasil, isian } = await pratinjauMassal(prisma, mentah, pengaturan, new Date(), grupIds);
    const salah = hasil.filter((h) => h.galat).length;
    if (b.simpan !== true) return NextResponse.json({ baris: hasil, bisaSimpan: salah === 0, sidik: sidikPeringatan(hasil) });
    if (salah) return NextResponse.json({ pesan: `Ada ${salah} baris yang belum benar. Perbaiki dulu, lalu simpan lagi. Tidak ada sesi yang dibuat.`, baris: hasil }, { status: 400 });

    const pelaku = { admin, grupIds, ctx: konteksDari(req) };
    const daftar = isian as IsianReguler[];
    const akhir = await prisma.$transaction(async (tx): Promise<Gagal | { gagal?: undefined; ids: number[] }> => {
      // Simpan ganda (klik dua kali, dua tab) diserialkan di sini: yang kedua menunggu, lalu melihat sesi yang sudah dibuat yang pertama dan ditolak sebagai jadwal ganda.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${KUNCI_SIMPAN_MASSAL}::bigint)`;
      // Urutan kunci: advisory massal, lalu SEMUA siswa dari semua kelas sekaligus (FOR SHARE, urut id), baru sesi per baris. Kenaikan kelas
      // (terapkanKenaikan.ts) mengunci siswa FOR UPDATE urut id global; mengunci per baris akan menyelang-nyeling urutan itu dan bisa deadlock.
      await siswaAktifTerkunci(tx, [...new Set(daftar.flatMap((d) => d.kelasIds))]);
      const ulang = await bentrokBaris(tx, daftar, grupIds);
      if (ulang.some((h) => h.galat)) {
        return { gagal: { status: 409, isi: { pesan: 'Ada jadwal yang sama persis dengan jadwal lain (mungkin sudah tersimpan). Tidak ada sesi yang dibuat.', baris: ulang } } };
      }
      if (ulang.some((h) => h.peringatan.length) && (b.peringatanDiperiksa !== true || b.sidikPeringatan !== sidikPeringatan(ulang))) {
        // Peringatan yang dihitung ulang berbeda dari yang dilihat admin (atau belum ditandai): kirim yang terbaru untuk diperiksa lagi.
        return { gagal: { status: 409, isi: { pesan: 'Ada peringatan yang belum Anda periksa atau sudah berubah sejak Anda memeriksa. Tidak ada sesi yang dibuat.', perluPeriksa: true, baris: ulang, sidik: sidikPeringatan(ulang) } } };
      }
      const ids: number[] = [];
      for (const [i, isi] of daftar.entries()) {
        try {
          ids.push((await buatSesiReguler(tx, isi, pelaku)).id);
        } catch (e) {
          if (e instanceof GalatApi) throw new GalatApi(e.status, `Baris ${i + 1}: ${e.pesan} Tidak ada sesi yang dibuat.`);
          throw e;
        }
      }
      return { ids };
    }, PILIHAN_TX_MASSAL);
    if (akhir.gagal) return NextResponse.json(akhir.gagal.isi, { status: akhir.gagal.status });
    return NextResponse.json({ ids: akhir.ids, jumlah: akhir.ids.length });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
