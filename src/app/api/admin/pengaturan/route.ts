import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { GalatApi, bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { prisma } from '@/lib/db';
import { PANJANG_JUDUL_LOGIN, rapikanJudulLogin } from '@/lib/judulLogin';
import { catatLog, konteksDari } from '@/lib/log';
import { setPengaturan } from '@/lib/settings';
import { DURASI_UNGGAH_MAKS, DURASI_UNGGAH_MIN } from '@/lib/unggahFoto';
import { peringatanToleransiEdit } from '@/lib/validasiSesi';

export const dynamic = 'force-dynamic';

/**
 * WAKTU-05: toleransi edit global, diatur Admin Utama; toleransi kumpul dan masuk lebih awal diatur per sesi di halaman Pantau.
 * Juga sakelar fitur ganti password, suara sirine (Jo #4/#7), default durasi unggah foto hitungan (Jo #2), dan judul halaman login.
 * Hanya bagian yang dikirim yang diubah.
 */
export async function POST(req: Request) {
  try {
    const a = await aksesAdminUtama('Hanya Admin Utama yang dapat mengubah pengaturan.');
    const b = await bacaBodyJson(req);
    const diubah: Record<string, number | boolean | string> = {};
    let peringatan: string | null = null;

    if (b.toleransiEditMenit !== undefined) {
      const edit = Number(b.toleransiEditMenit);
      if (!Number.isInteger(edit) || edit < 0 || edit > 30) throw new GalatApi(400, 'Toleransi edit harus bilangan bulat 0–30 menit.');
      await setPengaturan('toleransiEditMenit', edit);
      diubah.toleransiEditMenit = edit;
      peringatan = peringatanToleransiEdit(await prisma.sesiUjian.count({ where: { ditutupAt: null, toleransiKumpulMenit: { lte: edit } } }), edit);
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

    if (b.judulLogin !== undefined) {
      const judul = rapikanJudulLogin(b.judulLogin);
      if (!judul) throw new GalatApi(400, `Judul halaman login wajib diisi, maksimal ${PANJANG_JUDUL_LOGIN} karakter.`);
      await setPengaturan('judulLogin', judul);
      diubah.judulLogin = judul;
    }

    if (Object.keys(diubah).length === 0) throw new GalatApi(400, 'Tidak ada pengaturan yang diubah.');
    await catatLog({ kode: 'PENGATURAN_DIUBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: diubah, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true, peringatan });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
