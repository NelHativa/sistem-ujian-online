import { jawabGalatApi } from '@/lib/galatApi';
import { aksesGuru } from '@/lib/guruApi';
import { buatTemplatSoal } from '@/lib/imporSoal';

/** Templat Excel untuk impor soal (lembar Soal, Petunjuk, Contoh). */
export async function GET() {
  try {
    await aksesGuru();
    const buffer = await buatTemplatSoal();
    return new Response(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="templat-impor-soal.xlsx"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
