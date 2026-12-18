import { NextResponse } from 'next/server';
import { aksesAdmin, kelasDalamCakupan } from '@/lib/adminApi';
import { idDariUrl, teksPenugasan, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

/** Menghapus penugasan. Paket soal guru tidak ikut terhapus. Kelas penugasan harus berada dalam cakupan admin. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdmin();
    const id = idDariUrl((await params).id);
    const penugasan = await prisma.penugasan.findUnique({ where: { id }, include: { guru: true, mapel: true, kelas: true } });
    if (!penugasan) throw new GalatApi(404, 'Penugasan tidak ditemukan.');
    await kelasDalamCakupan(a.grupIds, penugasan.kelasId);
    await prisma.penugasan.delete({ where: { id } });
    await catatLog({
      kode: 'MASTER_DIHAPUS',
      aktorTipe: 'ADMIN',
      aktorId: a.admin.id,
      data: { entitas: 'penugasan', id, nama: teksPenugasan(penugasan.guru.nama, penugasan.mapel.nama, penugasan.kelas.nama) },
      ctx: konteksDari(req),
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, {}));
  }
}
