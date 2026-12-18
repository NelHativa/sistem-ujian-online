import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { normalPeriode, objekBody, PESAN_BUKAN_UTAMA_PERIODE } from '@/lib/dataMaster';
import { jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';
import { simpanPeriode } from '@/lib/periode';

/** Menambah periode semester (P3-04). Hanya Admin Utama. */
export async function POST(req: Request) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_PERIODE);
    const data = normalPeriode(objekBody(await req.json().catch(() => null)));
    const { id } = await simpanPeriode(data);
    await catatLog({ kode: 'PERIODE_DIUBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { aksi: 'TAMBAH', id, ...data }, ctx: konteksDari(req) });
    return NextResponse.json({ id });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
