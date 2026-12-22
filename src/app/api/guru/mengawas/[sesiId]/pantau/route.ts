import { NextResponse } from 'next/server';
import { jawabGalatApi } from '@/lib/galatApi';
import { idDariUrl } from '@/lib/idParam';
import { responsPantau } from '@/lib/pantau';
import { aksesSesiPengawas } from '@/lib/pengawas';

export const dynamic = 'force-dynamic';

/** Data pantau untuk guru pengawas (hanya sesi yang ditugaskan kepadanya). */
export async function GET(_req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const { sesi } = await aksesSesiPengawas(idDariUrl((await params).sesiId, 'Sesi tidak ditemukan.'));
    return NextResponse.json(await responsPantau(sesi));
  } catch (e) {
    return jawabGalatApi(e);
  }
}
