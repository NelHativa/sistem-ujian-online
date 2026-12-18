import { bacaPeriode } from '@/lib/aturanPeriode';
import { aksesAdmin } from '@/lib/adminApi';
import { prisma } from '@/lib/db';
import { LABEL_JENIS_UJIAN } from '@/lib/format';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { idDariUrl } from '@/lib/idParam';
import { buatExcelLeger } from '@/lib/leger';
import { responsExcel } from '@/lib/unduhan';

/** Ekspor leger nilai satu kelas (admin, dibatasi grupnya). Query: kelas, periode ("2026/2027|GANJIL"), jenis. */
export async function GET(req: Request) {
  try {
    const a = await aksesAdmin();
    const url = new URL(req.url);
    const kelas = await prisma.kelas.findUnique({ where: { id: idDariUrl(url.searchParams.get('kelas') ?? '', 'Kelas tidak ditemukan di grup Anda.') } });
    if (!kelas || !a.grupIds.includes(kelas.grupId)) throw new GalatApi(403, 'Kelas tidak ditemukan di grup Anda.');
    const periode = bacaPeriode(url.searchParams.get('periode'));
    const jenis = url.searchParams.get('jenis') ?? '';
    if (!periode || !LABEL_JENIS_UJIAN[jenis]) throw new GalatApi(400, 'Periode atau jenis ujian tidak valid.');
    const { nama, buffer } = await buatExcelLeger(kelas.id, periode, jenis, a.admin.nama);
    return responsExcel(nama, buffer);
  } catch (e) {
    return jawabGalatApi(e);
  }
}
