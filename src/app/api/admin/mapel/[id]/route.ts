import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { idDariUrl, normalMapel, objekBody, PESAN_BUKAN_UTAMA_MAPEL, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

const GALAT_UNIK_MAPEL = { nama: 'Nama mapel sudah dipakai.' };

/** Mengubah mata pelajaran. Hanya Admin Utama. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_MAPEL);
    const id = idDariUrl((await params).id);
    if (!(await prisma.mapel.findUnique({ where: { id } }))) throw new GalatApi(404, 'Mapel tidak ditemukan.');
    const data = normalMapel(objekBody(await req.json().catch(() => null)));
    const mapel = await prisma.mapel.update({ where: { id }, data });
    await catatLog({ kode: 'MASTER_DIUBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'mapel', id, nama: mapel.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, GALAT_UNIK_MAPEL));
  }
}

/** Menghapus mapel hanya bila tidak dipakai paket soal maupun penugasan. Hanya Admin Utama. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_MAPEL);
    const id = idDariUrl((await params).id);
    const mapel = await prisma.mapel.findUnique({ where: { id }, include: { _count: { select: { paket: true, penugasan: true } } } });
    if (!mapel) throw new GalatApi(404, 'Mapel tidak ditemukan.');
    const dipakai: string[] = [];
    if (mapel._count.paket > 0) dipakai.push(`${mapel._count.paket} paket soal`);
    if (mapel._count.penugasan > 0) dipakai.push(`${mapel._count.penugasan} penugasan guru`);
    if (dipakai.length > 0) throw new GalatApi(409, `Mapel ${mapel.nama} masih dipakai ${dipakai.join(' dan ')}. Hapus datanya dulu.`);
    await prisma.mapel.delete({ where: { id } });
    await catatLog({ kode: 'MASTER_DIHAPUS', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'mapel', id, nama: mapel.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, {}, 'Mapel masih dipakai data lain. Hapus datanya dulu.'));
  }
}
