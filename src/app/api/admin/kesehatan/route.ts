import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { jawabGalatApi } from '@/lib/galatApi';
import { dataKesehatan } from '@/lib/kesehatan';

/** Raka #14: ringkasan kesehatan sistem untuk Admin Utama, dimuat ulang halaman kesehatan tiap 15 detik selama tab terlihat. */
export async function GET() {
  try {
    await aksesAdminUtama('Hanya Admin Utama yang dapat melihat kesehatan sistem.');
    return NextResponse.json(await dataKesehatan(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
