import { NextResponse } from 'next/server';
import { aksesSesiAdmin } from '@/lib/adminApi';
import { bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { konteksDari } from '@/lib/log';
import { hapusSesi, ubahSesi } from '@/lib/ubahSesi';

type Params = { params: Promise<{ id: string }> };

/** Ubah jam, isi, ruang, dan pengawas sesi (Raka #10, #11, #12). Field yang tidak dikirim tidak diubah; aturannya di ubahSesi(). */
export async function PATCH(req: Request, { params }: Params) {
  try {
    const { admin, grupIds, sesi } = await aksesSesiAdmin(Number((await params).id));
    const hasil = await ubahSesi(sesi.id, await bacaBodyJson(req), { admin, grupIds, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true, ...hasil });
  } catch (e) {
    return jawabGalatApi(e);
  }
}

/** Hapus sesi yang belum dimasuki siswa satu pun (Raka #11). */
export async function DELETE(req: Request, { params }: Params) {
  try {
    const { admin, grupIds, sesi } = await aksesSesiAdmin(Number((await params).id));
    await hapusSesi(sesi.id, { admin, grupIds, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
