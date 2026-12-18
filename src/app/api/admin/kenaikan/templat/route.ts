import { aksesAdminUtama } from '@/lib/adminApi';
import { prisma } from '@/lib/db';
import { buatTemplatKenaikan } from '@/lib/excelKenaikan';
import { isoTanggalWIB } from '@/lib/format';
import { jawabGalatApi } from '@/lib/galatApi';
import { PESAN_BUKAN_UTAMA_KENAIKAN } from '@/lib/kenaikanKelas';
import { responsExcel } from '@/lib/unduhan';

/** Templat kenaikan kelas berisi semua siswa AKTIF, urut kelas lalu nomor urut. Hanya Admin Utama. */
export async function GET() {
  try {
    await aksesAdminUtama(PESAN_BUKAN_UTAMA_KENAIKAN);
    const [siswa, kelas] = await Promise.all([
      prisma.siswa.findMany({
        where: { status: 'AKTIF' },
        select: { nis: true, nisn: true, nama: true, kelas: { select: { nama: true } } },
        orderBy: [{ kelas: { nama: 'asc' } }, { noUrut: 'asc' }, { nama: 'asc' }],
      }),
      prisma.kelas.findMany({ select: { nama: true, tingkat: true }, orderBy: { nama: 'asc' } }),
    ]);
    const buffer = await buatTemplatKenaikan(siswa.map((s) => ({ ...s, kelas: s.kelas.nama })), kelas);
    return responsExcel(`Kenaikan-kelas_${isoTanggalWIB(new Date())}.xlsx`, buffer);
  } catch (e) {
    return jawabGalatApi(e);
  }
}
