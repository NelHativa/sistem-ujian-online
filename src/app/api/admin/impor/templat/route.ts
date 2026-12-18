import { aksesAdmin, aksesAdminUtama } from '@/lib/adminApi';
import { PESAN_BUKAN_UTAMA_GURU } from '@/lib/dataMaster';
import { buatBerkasTemplat } from '@/lib/excelImpor';
import { jawabGalatApi } from '@/lib/galatApi';
import { jenisImporDari } from '@/lib/imporDataMaster';

/** Unduh templat impor. Templat guru hanya untuk Admin Utama. */
export async function GET(req: Request) {
  try {
    const jenis = jenisImporDari(new URL(req.url).searchParams.get('jenis'));
    if (jenis === 'guru') await aksesAdminUtama(PESAN_BUKAN_UTAMA_GURU);
    else await aksesAdmin();
    const buffer = await buatBerkasTemplat(jenis);
    return new Response(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="templat-impor-${jenis}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
