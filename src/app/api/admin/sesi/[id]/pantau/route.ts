import { NextResponse } from 'next/server';
import { aksesSesiAdmin } from '@/lib/adminApi';
import { jawabGalatApi } from '@/lib/galatApi';
import { responsPantau } from '@/lib/pantau';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { sesi } = await aksesSesiAdmin(Number((await params).id));
    return NextResponse.json(await responsPantau(sesi));
  } catch (e) {
    return jawabGalatApi(e);
  }
}
