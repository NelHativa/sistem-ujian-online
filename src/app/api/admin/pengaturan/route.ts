import { NextResponse } from 'next/server';
import { aksesAdmin } from '@/lib/adminApi';
import { GalatApi, jawabGalatApi } from '@/lib/guruApi';
import { catatLog, konteksDari } from '@/lib/log';
import { setPengaturan } from '@/lib/settings';

/**
 * WAKTU-05: toleransi edit global, diatur Admin Utama. Toleransi kumpul dan masuk lebih awal diatur per sesi di halaman Pantau.
 * Juga sakelar fitur ganti password. Hanya bagian yang dikirim yang diubah.
 */
export async function POST(req: Request) {
  try {
    const a = await aksesAdmin();
    if (a.admin.peran !== 'UTAMA') throw new GalatApi(403, 'Hanya Admin Utama yang dapat mengubah pengaturan.');
    const b = await req.json();
    const diubah: Record<string, unknown> = {};

    if (b.toleransiEditMenit !== undefined) {
      const edit = Number(b.toleransiEditMenit);
      if (!Number.isInteger(edit) || edit < 0 || edit > 30) throw new GalatApi(400, 'Toleransi edit harus bilangan bulat 0–30 menit.');
      await setPengaturan('toleransiEditMenit', edit);
      diubah.toleransiEditMenit = edit;
    }

    if (b.gantiPasswordAktif !== undefined) {
      if (typeof b.gantiPasswordAktif !== 'boolean') throw new GalatApi(400, 'Permintaan tidak valid.');
      await setPengaturan('gantiPasswordAktif', b.gantiPasswordAktif);
      diubah.gantiPasswordAktif = b.gantiPasswordAktif;
    }

    if (Object.keys(diubah).length === 0) throw new GalatApi(400, 'Tidak ada pengaturan yang diubah.');
    await catatLog({ kode: 'PENGATURAN_DIUBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: diubah, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
