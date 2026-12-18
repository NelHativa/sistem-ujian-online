import { aksesAdminUtama } from '@/lib/adminApi';
import { buatExcelNilaiTahun } from '@/lib/eksporNilai';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { tahunAjaranSah } from '@/lib/keluargaSesi';
import { PESAN_BUKAN_UTAMA_KENAIKAN } from '@/lib/kenaikanKelas';
import { responsExcel } from '@/lib/unduhan';

/** Seluruh Nilai Akhir satu tahun ajaran, semua kelas. Query: tahun ("2026/2027"). Hanya Admin Utama. */
export async function GET(req: Request) {
  try {
    await aksesAdminUtama(PESAN_BUKAN_UTAMA_KENAIKAN);
    const tahun = new URL(req.url).searchParams.get('tahun');
    if (!tahunAjaranSah(tahun)) throw new GalatApi(400, 'Tahun ajaran tidak valid.');
    const { nama, buffer } = await buatExcelNilaiTahun(tahun);
    return responsExcel(nama, buffer);
  } catch (e) {
    return jawabGalatApi(e);
  }
}
