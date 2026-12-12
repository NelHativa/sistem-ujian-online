import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { LOGIN_PERAN, NAMA_COOKIE, Peran } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { catatLog, konteksDari } from '@/lib/log';

export async function POST(req: Request) {
  const { peran } = (await req.json().catch(() => ({}))) as { peran: Peran };
  if (!['SISWA', 'GURU', 'ADMIN'].includes(peran)) return NextResponse.json({ ok: false }, { status: 400 });
  const jar = await cookies();
  const sid = jar.get(NAMA_COOKIE[peran])?.value;
  if (sid) {
    const s = await prisma.sesiLogin.findUnique({ where: { id: sid } });
    if (s?.aktif) {
      await prisma.sesiLogin.update({ where: { id: sid }, data: { aktif: false } });
      await catatLog({ kode: 'LOGOUT', aktorTipe: peran, aktorId: s.akunId, ctx: konteksDari(req) });
    }
  }
  // Path harus sama dengan saat cookie dibuat (`/`). Tanpa path, browser menghapus cookie di path lain dan cookie ini tetap ada.
  jar.delete({ name: NAMA_COOKIE[peran], path: '/' });
  return NextResponse.json({ ok: true, tujuan: LOGIN_PERAN[peran] });
}
