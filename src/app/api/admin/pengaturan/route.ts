import { NextResponse } from 'next/server';
import { aksesAdmin } from '@/lib/adminApi';
import { GalatApi, jawabGalatApi } from '@/lib/guruApi';
import { catatLog, konteksDari } from '@/lib/log';
import { setPengaturan } from '@/lib/settings';
import { DURASI_UNGGAH_MAKS, DURASI_UNGGAH_MIN } from '@/lib/unggahFoto';

export const dynamic = 'force-dynamic';

async function aksesAdminUtama() {
  const a = await aksesAdmin();
  if (a.admin.peran !== 'UTAMA') throw new GalatApi(403, 'Hanya Admin Utama yang dapat mengubah pengaturan.');
  return a;
}

/**
 * WAKTU-05: toleransi diatur Admin Utama. Juga sakelar fitur ganti password, suara sirine (Jo #4/#7),
 * dan default durasi unggah foto hitungan (Jo #2). Hanya bagian yang dikirim yang diubah.
 */
export async function POST(req: Request) {
  try {
    const a = await aksesAdminUtama();
    const b = await req.json();
    const diubah: Record<string, number | boolean> = {};

    if (b.toleransiEditMenit !== undefined || b.toleransiKumpulMenit !== undefined) {
      const edit = Math.round(Number(b.toleransiEditMenit));
      const kumpul = Math.round(Number(b.toleransiKumpulMenit));
      if (!(edit >= 0 && edit <= 30) || !(kumpul > edit && kumpul <= 60)) throw new GalatApi(400, 'Toleransi kumpul harus lebih besar dari toleransi edit (maks. 60 menit).');
      await setPengaturan('toleransiEditMenit', edit);
      await setPengaturan('toleransiKumpulMenit', kumpul);
      Object.assign(diubah, { toleransiEditMenit: edit, toleransiKumpulMenit: kumpul });
    }

    if (b.gantiPasswordAktif !== undefined) {
      if (typeof b.gantiPasswordAktif !== 'boolean') throw new GalatApi(400, 'Permintaan tidak valid.');
      await setPengaturan('gantiPasswordAktif', b.gantiPasswordAktif);
      diubah.gantiPasswordAktif = b.gantiPasswordAktif;
    }

    if (b.suaraSirine !== undefined) {
      if (typeof b.suaraSirine !== 'boolean') throw new GalatApi(400, 'Permintaan tidak valid.');
      await setPengaturan('suaraSirine', b.suaraSirine);
      diubah.suaraSirine = b.suaraSirine;
    }

    // Jo #2: default jendela unggah foto hitungan setelah jam selesai sesi; bisa ditimpa per sesi oleh admin/pengawas.
    if (b.durasiUnggahFotoMenit !== undefined) {
      const menit = b.durasiUnggahFotoMenit;
      if (typeof menit !== 'number' || !Number.isInteger(menit) || menit < DURASI_UNGGAH_MIN || menit > DURASI_UNGGAH_MAKS) {
        throw new GalatApi(400, `Durasi unggah foto hitungan harus bilangan bulat ${DURASI_UNGGAH_MIN}–${DURASI_UNGGAH_MAKS} menit.`);
      }
      await setPengaturan('durasiUnggahFotoMenit', menit);
      diubah.durasiUnggahFotoMenit = menit;
    }

    if (Object.keys(diubah).length === 0) throw new GalatApi(400, 'Tidak ada pengaturan yang diubah.');
    await catatLog({ kode: 'PENGATURAN_DIUBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: diubah, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
