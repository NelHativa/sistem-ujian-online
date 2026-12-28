import { bacaPeriode } from '@/lib/aturanPeriode';
import { aksesAdmin } from '@/lib/adminApi';
import { prisma } from '@/lib/db';
import { LABEL_JENIS_UJIAN } from '@/lib/format';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { idDariUrl } from '@/lib/idParam';
import { buatExcelLeger, SEMUA_KELAS } from '@/lib/leger';
import { responsExcel } from '@/lib/unduhan';

async function pilihanKelas(isi: string, grupIds: number[]): Promise<number | number[]> {
  if (isi === SEMUA_KELAS) {
    const daftar = await prisma.kelas.findMany({ where: { grupId: { in: grupIds } }, orderBy: [{ tingkat: 'asc' }, { nama: 'asc' }], select: { id: true } });
    return daftar.map((k) => k.id);
  }
  const kelas = await prisma.kelas.findUnique({ where: { id: idDariUrl(isi, 'Kelas tidak ditemukan di grup Anda.') } });
  if (!kelas || !grupIds.includes(kelas.grupId)) throw new GalatApi(403, 'Kelas tidak ditemukan di grup Anda.');
  return kelas.id;
}

/** Ekspor leger nilai satu kelas, atau semua kelas di grup admin (`kelas=semua`). Query: kelas, periode ("2026/2027|GANJIL"), jenis. */
export async function GET(req: Request) {
  try {
    const a = await aksesAdmin();
    const url = new URL(req.url);
    const pilihan = await pilihanKelas(url.searchParams.get('kelas') ?? '', a.grupIds);
    const periode = bacaPeriode(url.searchParams.get('periode'));
    const jenis = url.searchParams.get('jenis') ?? '';
    if (!periode || !LABEL_JENIS_UJIAN[jenis]) throw new GalatApi(400, 'Periode atau jenis ujian tidak valid.');
    const { nama, buffer } = await buatExcelLeger(pilihan, periode, jenis, a.admin.nama);
    return responsExcel(nama, buffer);
  } catch (e) {
    return jawabGalatApi(e);
  }
}
