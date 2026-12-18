import { NextResponse } from 'next/server';
import { aksesAdmin, grupDalamCakupan } from '@/lib/adminApi';
import { normalKelas, objekBody, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

const GALAT_UNIK_KELAS = { nama: 'Nama kelas sudah dipakai kelas lain.' };

/** Menambah kelas. Grup kelas harus berada dalam cakupan admin. */
export async function POST(req: Request) {
  try {
    const a = await aksesAdmin();
    const data = normalKelas(objekBody(await req.json().catch(() => null)));
    await grupDalamCakupan(a.grupIds, data.grupId);
    const kelas = await prisma.kelas.create({ data });
    await catatLog({ kode: 'MASTER_DITAMBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'kelas', id: kelas.id, nama: kelas.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ id: kelas.id });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, GALAT_UNIK_KELAS));
  }
}
