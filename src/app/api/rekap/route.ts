import { NextResponse } from 'next/server';
import { mengampuKelas } from '@/lib/aturanPenugasan';
import { PESAN_GANTI_PASSWORD_API, adminLogin, guruLogin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { buatExcelRekap } from '@/lib/excel';
import { idSah } from '@/lib/idParam';
import { responsExcel } from '@/lib/unduhan';

/** REKAP-03: guru mengekspor kelas yang diajarnya, admin mengekspor kelas di grupnya. */
export async function GET(req: Request) {
  // Login diperiksa lebih dulu, supaya balasan tidak membocorkan ada-tidaknya sesi atau kelas bagi yang belum login (P3-03).
  const [g, a] = await Promise.all([guruLogin(), adminLogin()]);
  if (!g && !a) return NextResponse.json({ pesan: 'Harus login.' }, { status: 401 });
  if (g?.guru.harusGantiPassword || a?.admin.harusGantiPassword) return NextResponse.json({ pesan: PESAN_GANTI_PASSWORD_API }, { status: 403 });

  const url = new URL(req.url);
  const sesiId = Number(url.searchParams.get('sesiId'));
  const kelasId = Number(url.searchParams.get('kelasId'));
  if (!idSah(sesiId) || !idSah(kelasId)) return NextResponse.json({ pesan: 'Data tidak ditemukan.' }, { status: 404 });
  const sesi = await prisma.sesiUjian.findUnique({ where: { id: sesiId }, include: { paket: true } });
  const kelas = await prisma.kelas.findUnique({ where: { id: kelasId } });
  if (!sesi || !kelas) return NextResponse.json({ pesan: 'Data tidak ditemukan.' }, { status: 404 });

  let pengekspor: string | null = null;
  if (g && mengampuKelas(g.guru.penugasan, kelasId, sesi.paket.mapelId)) pengekspor = g.guru.nama;
  if (!pengekspor && a && a.grupIds.includes(kelas.grupId)) pengekspor = a.admin.nama;
  if (!pengekspor) return NextResponse.json({ pesan: 'Tidak berhak mengekspor kelas ini.' }, { status: 403 });

  const { nama, buffer } = await buatExcelRekap(sesiId, kelasId, pengekspor);
  return responsExcel(nama, buffer);
}
