import { NextResponse } from 'next/server';
import { aksesAdmin, grupDalamCakupan, kelasDalamCakupan } from '@/lib/adminApi';
import { idDariUrl, normalKelas, objekBody, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

const GALAT_UNIK_KELAS = { nama: 'Nama kelas sudah dipakai kelas lain.' };

/** Mengubah kelas. Kelas lama dan grup tujuan sama-sama harus berada dalam cakupan admin. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdmin();
    const id = idDariUrl((await params).id);
    const lama = await kelasDalamCakupan(a.grupIds, id);
    const data = normalKelas(objekBody(await req.json().catch(() => null)));
    if (data.grupId !== lama.grupId) await grupDalamCakupan(a.grupIds, data.grupId);
    const kelas = await prisma.kelas.update({ where: { id }, data });
    await catatLog({ kode: 'MASTER_DIUBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'kelas', id, nama: kelas.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, GALAT_UNIK_KELAS));
  }
}

/** Menghapus kelas hanya bila tidak punya siswa, data ujian (sesi dan peserta, P3-05), maupun penugasan guru. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdmin();
    const id = idDariUrl((await params).id);
    const kelas = await kelasDalamCakupan(a.grupIds, id);
    const [siswa, sesi, peserta, penugasan] = await Promise.all([
      prisma.siswa.count({ where: { kelasId: id } }),
      prisma.sesiKelas.count({ where: { kelasId: id } }),
      prisma.pesertaSesi.count({ where: { kelasId: id } }),
      prisma.penugasan.count({ where: { kelasId: id } }),
    ]);
    const dipakai: string[] = [];
    if (siswa > 0) dipakai.push(`${siswa} siswa`);
    if (sesi > 0) dipakai.push(`${sesi} sesi ujian`);
    if (peserta > 0) dipakai.push(`${peserta} peserta ujian`);
    if (penugasan > 0) dipakai.push(`${penugasan} penugasan guru`);
    if (dipakai.length > 0) throw new GalatApi(409, `Kelas ${kelas.nama} masih punya ${dipakai.join(', ')}. Pindahkan atau hapus dulu.`);
    await prisma.kelas.delete({ where: { id } });
    await catatLog({ kode: 'MASTER_DIHAPUS', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'kelas', id, nama: kelas.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, {}, 'Kelas masih dipakai data lain. Pindahkan datanya dulu.'));
  }
}
