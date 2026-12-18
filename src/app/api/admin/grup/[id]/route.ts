import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { idDariUrl, normalGrup, objekBody, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

const GALAT_UNIK_GRUP = { nama: 'Nama grup kelas sudah dipakai.' };

/** Mengubah grup kelas. Hanya Admin Utama. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdminUtama();
    const id = idDariUrl((await params).id);
    if (!(await prisma.grupKelas.findUnique({ where: { id } }))) throw new GalatApi(404, 'Grup kelas tidak ditemukan.');
    const data = normalGrup(objekBody(await req.json().catch(() => null)));
    const grup = await prisma.grupKelas.update({ where: { id }, data });
    await catatLog({ kode: 'MASTER_DIUBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'grup', id, nama: grup.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, GALAT_UNIK_GRUP));
  }
}

/** Menghapus grup kelas hanya bila tidak punya kelas dan admin. Hanya Admin Utama. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdminUtama();
    const id = idDariUrl((await params).id);
    const grup = await prisma.grupKelas.findUnique({ where: { id }, include: { _count: { select: { kelas: true, admins: true } } } });
    if (!grup) throw new GalatApi(404, 'Grup kelas tidak ditemukan.');
    const dipakai: string[] = [];
    if (grup._count.kelas > 0) dipakai.push(`${grup._count.kelas} kelas`);
    if (grup._count.admins > 0) dipakai.push(`${grup._count.admins} admin`);
    if (dipakai.length > 0) throw new GalatApi(409, `Grup ${grup.nama} masih berisi ${dipakai.join(' dan ')}. Pindahkan atau hapus dulu.`);
    await prisma.grupKelas.delete({ where: { id } });
    await catatLog({ kode: 'MASTER_DIHAPUS', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'grup', id, nama: grup.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, {}, 'Grup kelas masih dipakai data lain. Pindahkan datanya dulu.'));
  }
}
