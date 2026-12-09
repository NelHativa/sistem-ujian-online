import { NextResponse } from 'next/server';
import { bacaPeriode } from '@/lib/aturanNilai';
import { adminLogin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { LABEL_JENIS_UJIAN } from '@/lib/format';
import { buatExcelLeger } from '@/lib/leger';

/** Ekspor leger nilai satu kelas (admin, dibatasi grupnya). Query: kelas, periode ("2026/2027|Ganjil"), jenis. */
export async function GET(req: Request) {
  const a = await adminLogin();
  if (!a) return NextResponse.json({ pesan: 'Harus login sebagai admin.' }, { status: 401 });
  const url = new URL(req.url);
  const kelas = await prisma.kelas.findUnique({ where: { id: Number(url.searchParams.get('kelas')) } });
  if (!kelas || !a.grupIds.includes(kelas.grupId)) return NextResponse.json({ pesan: 'Kelas tidak ditemukan di grup Anda.' }, { status: 403 });
  const periode = bacaPeriode(url.searchParams.get('periode'));
  const jenis = url.searchParams.get('jenis') ?? '';
  if (!periode || !LABEL_JENIS_UJIAN[jenis]) return NextResponse.json({ pesan: 'Periode atau jenis ujian tidak valid.' }, { status: 400 });
  const { nama, buffer } = await buatExcelLeger(kelas.id, periode, jenis, a.admin.nama);
  return new Response(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${nama}"`,
      'Cache-Control': 'no-store',
    },
  });
}
