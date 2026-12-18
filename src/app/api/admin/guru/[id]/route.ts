import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { aktifDariInput, idDariUrl, normalGuru, objekBody, PESAN_BUKAN_UTAMA_GURU, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

const GALAT_UNIK_GURU = { nomorInduk: 'Nomor induk sudah dipakai guru lain.' };

/**
 * Mengubah guru. Password tidak ikut berubah walaupun tanggal lahir diubah.
 * Bila akun dinonaktifkan, sesi login guru itu ikut diakhiri dalam transaksi yang sama. Hanya Admin Utama.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_GURU);
    const id = idDariUrl((await params).id);
    const lama = await prisma.guru.findUnique({ where: { id } });
    if (!lama) throw new GalatApi(404, 'Guru tidak ditemukan.');
    const isian = objekBody(await req.json().catch(() => null));
    const data = normalGuru(isian);
    const aktif = aktifDariInput(isian.aktif);

    const perbarui = prisma.guru.update({ where: { id }, data: { ...data, aktif } });
    if (lama.aktif && aktif === false) {
      await prisma.$transaction([perbarui, prisma.sesiLogin.updateMany({ where: { akunTipe: 'GURU', akunId: id, aktif: true }, data: { aktif: false } })]);
    } else {
      await perbarui;
    }
    await catatLog({ kode: 'MASTER_DIUBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'guru', id, nama: data.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, GALAT_UNIK_GURU));
  }
}

/** Menghapus guru hanya bila tidak punya paket soal, penugasan, maupun tugas pengawas. Selain itu akun cukup dinonaktifkan. Hanya Admin Utama. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_GURU);
    const id = idDariUrl((await params).id);
    const guru = await prisma.guru.findUnique({ where: { id }, include: { _count: { select: { paket: true, penugasan: true, mengawas: true } } } });
    if (!guru) throw new GalatApi(404, 'Guru tidak ditemukan.');
    const dipakai: string[] = [];
    if (guru._count.paket > 0) dipakai.push(`${guru._count.paket} paket soal`);
    if (guru._count.penugasan > 0) dipakai.push(`${guru._count.penugasan} penugasan`);
    if (guru._count.mengawas > 0) dipakai.push(`${guru._count.mengawas} tugas pengawas`);
    if (dipakai.length > 0) throw new GalatApi(409, `Guru ${guru.nama} masih punya ${dipakai.join(', ')}. Nonaktifkan akunnya saja bila guru tidak lagi mengajar.`);
    await prisma.$transaction([prisma.sesiLogin.deleteMany({ where: { akunTipe: 'GURU', akunId: id } }), prisma.guru.delete({ where: { id } })]);
    await catatLog({ kode: 'MASTER_DIHAPUS', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'guru', id, nama: guru.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, {}, 'Guru masih dipakai data lain. Nonaktifkan akunnya saja.'));
  }
}
