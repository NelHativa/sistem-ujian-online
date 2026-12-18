import { NextResponse } from 'next/server';
import { aksesAdmin, aksesAdminUtama } from '@/lib/adminApi';
import { GalatApi, bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { idSah } from '@/lib/idParam';
import { konteksDari } from '@/lib/log';
import { MAKS_SESI_PER_AKSI, aksiPerSesi, bersihkanFoto, bersihkanGambar, bersihkanSesiLogin, hitungPembersihan, type PelakuBersih } from '@/lib/pembersihan';
import type { AksiSesi } from '@/lib/retensi';

const PESAN_UTAMA = 'Hanya Admin Utama yang dapat menjalankan pembersihan data massal.';
const AKSI_SESI: readonly AksiSesi[] = ['FOTO_HITUNGAN', 'LOG_SISWA', 'HAPUS_SESI'];

/** P3-08: jumlah dan ukuran data yang boleh dibersihkan (Admin Utama). Hanya membaca, tidak menghapus apa pun. */
export async function GET() {
  try {
    await aksesAdminUtama(PESAN_UTAMA);
    return NextResponse.json(await hitungPembersihan({ now: new Date() }));
  } catch (e) {
    return jawabGalatApi(e);
  }
}

/**
 * Aksi pembersihan. Syaratnya selalu diperiksa ulang di server, tepat sebelum menghapus.
 * - Massal (Admin Utama): { jenis: 'GAMBAR_SOAL' | 'SESI_LOGIN' | 'FOTO_HITUNGAN' }.
 * - Per sesi (Admin Utama, atau Admin Grup untuk sesi dalam cakupannya): { aksi: 'FOTO_HITUNGAN' | 'LOG_SISWA' | 'HAPUS_SESI', sesiIds: number[] };
 *   hasilnya per sesi, termasuk yang dilewati beserta alasannya.
 */
export async function POST(req: Request) {
  try {
    const a = await aksesAdmin();
    const b = await bacaBodyJson(req);
    const now = new Date();
    const ctx = konteksDari(req);
    if (b.aksi !== undefined) {
      if (!AKSI_SESI.includes(b.aksi)) throw new GalatApi(400, 'Aksi tidak dikenal.');
      const ids: unknown = b.sesiIds;
      if (!Array.isArray(ids) || !ids.length || !ids.every(idSah)) throw new GalatApi(400, 'Pilih sedikitnya satu sesi.');
      if (ids.length > MAKS_SESI_PER_AKSI) throw new GalatApi(400, `Paling banyak ${MAKS_SESI_PER_AKSI} sesi sekali proses.`);
      const hasil = await aksiPerSesi(b.aksi, [...new Set(ids as number[])], { now, admin: a.admin, grupIds: a.grupIds, ctx, utama: a.admin.peran === 'UTAMA' });
      return NextResponse.json({ hasil });
    }
    if (a.admin.peran !== 'UTAMA') throw new GalatApi(403, PESAN_UTAMA);
    const pelaku: PelakuBersih = { aktorTipe: 'ADMIN', admin: a.admin, ctx };
    if (b.jenis === 'GAMBAR_SOAL') return NextResponse.json(await bersihkanGambar({ now, pelaku }));
    if (b.jenis === 'SESI_LOGIN') return NextResponse.json(await bersihkanSesiLogin({ now, pelaku }));
    if (b.jenis === 'FOTO_HITUNGAN') return NextResponse.json(await bersihkanFoto({ now, pelaku }));
    throw new GalatApi(400, 'Jenis pembersihan tidak dikenal.');
  } catch (e) {
    return jawabGalatApi(e);
  }
}
