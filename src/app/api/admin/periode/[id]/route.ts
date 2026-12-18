import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { idDariUrl, normalPeriode, objekBody, PESAN_BUKAN_UTAMA_PERIODE } from '@/lib/dataMaster';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';
import { hapusPeriode, simpanPeriode } from '@/lib/periode';

/** Mengubah periode semester. Hanya Admin Utama. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_PERIODE);
    const id = idDariUrl((await params).id);
    const data = normalPeriode(objekBody(await req.json().catch(() => null)));
    const { lama } = await simpanPeriode(data, id);
    await catatLog({ kode: 'PERIODE_DIUBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { aksi: 'UBAH', id, ...data, lama }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(e);
  }
}

/** Menghapus periode. Sesi ujian di rentang itu kembali memakai hitungan Juli–Juni. Hanya Admin Utama. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_PERIODE);
    const id = idDariUrl((await params).id);
    const lama = await hapusPeriode(id);
    if (!lama) throw new GalatApi(404, 'Periode tidak ditemukan.');
    await catatLog({ kode: 'PERIODE_DIUBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { aksi: 'HAPUS', ...lama }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
