import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { normalGrup, objekBody, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

const GALAT_UNIK_GRUP = { nama: 'Nama grup kelas sudah dipakai.' };

/** Menambah grup kelas. Hanya Admin Utama. */
export async function POST(req: Request) {
  try {
    const a = await aksesAdminUtama();
    const data = normalGrup(objekBody(await req.json().catch(() => null)));
    const grup = await prisma.grupKelas.create({ data });
    await catatLog({ kode: 'MASTER_DITAMBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'grup', id: grup.id, nama: grup.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ id: grup.id });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, GALAT_UNIK_GRUP));
  }
}
