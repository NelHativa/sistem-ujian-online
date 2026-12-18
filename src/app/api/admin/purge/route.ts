import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { teksKonfirmasiPurge } from '@/lib/aturanPurge';
import { GalatApi, bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { tahunAjaranSah } from '@/lib/keluargaSesi';
import { PESAN_BUKAN_UTAMA_KENAIKAN } from '@/lib/kenaikanKelas';
import { konteksDari } from '@/lib/log';
import { purgeTahunAjaran, ringkasPurge } from '@/lib/purgeTahunAjaran';

const PESAN_TAHUN = 'Tahun ajaran tidak valid.';

/** Hitungan data yang akan dihapus dan sesi yang dilewati. Query: tahun ("2026/2027"). Tidak mengubah apa pun. */
export async function GET(req: Request) {
  try {
    await aksesAdminUtama(PESAN_BUKAN_UTAMA_KENAIKAN);
    const tahun = new URL(req.url).searchParams.get('tahun');
    if (!tahunAjaranSah(tahun)) throw new GalatApi(400, PESAN_TAHUN);
    return NextResponse.json(await ringkasPurge(tahun, new Date()));
  } catch (e) {
    return jawabGalatApi(e);
  }
}

/**
 * Menghapus permanen rincian satu tahun ajaran, sebanyak yang sempat dalam satu permintaan; klien mengulang selama `sisa.siap` belum habis.
 * Body: { tahunAjaran, sudahEkspor: true, konfirmasi: "HAPUS 2026/2027" }, diperiksa di setiap permintaan.
 */
export async function POST(req: Request) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_KENAIKAN);
    const b = await bacaBodyJson(req);
    const tahunAjaran: unknown = b.tahunAjaran;
    if (!tahunAjaranSah(tahunAjaran)) throw new GalatApi(400, PESAN_TAHUN);
    if (b.sudahEkspor !== true) throw new GalatApi(400, 'Centang dulu bahwa nilai sudah diekspor dan database sudah disalin.');
    if (b.konfirmasi !== teksKonfirmasiPurge(tahunAjaran)) throw new GalatApi(400, `Ketik persis "${teksKonfirmasiPurge(tahunAjaran)}" untuk melanjutkan.`);
    return NextResponse.json(await purgeTahunAjaran(tahunAjaran, new Date(), { adminId: a.admin.id, ctx: konteksDari(req) }));
  } catch (e) {
    return jawabGalatApi(e);
  }
}
