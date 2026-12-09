import { NextResponse } from 'next/server';
import { guruLogin } from '@/lib/auth';
import { buatTemplatSoal } from '@/lib/imporSoal';

/** Templat Excel untuk impor soal (lembar Soal, Petunjuk, Contoh). */
export async function GET() {
  if (!(await guruLogin())) return NextResponse.json({ pesan: 'Harus login sebagai guru.' }, { status: 401 });
  const buffer = await buatTemplatSoal();
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="templat-impor-soal.xlsx"',
      'Cache-Control': 'no-store',
    },
  });
}
