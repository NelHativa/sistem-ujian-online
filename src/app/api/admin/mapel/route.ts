import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { normalMapel, objekBody, PESAN_BUKAN_UTAMA_MAPEL, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

const GALAT_UNIK_MAPEL = { nama: 'Nama mapel sudah dipakai.' };

/** Menambah mata pelajaran. Hanya Admin Utama. */
export async function POST(req: Request) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_MAPEL);
    const data = normalMapel(objekBody(await req.json().catch(() => null)));
    const mapel = await prisma.mapel.create({ data });
    await catatLog({ kode: 'MASTER_DITAMBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'mapel', id: mapel.id, nama: mapel.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ id: mapel.id });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, GALAT_UNIK_MAPEL));
  }
}
