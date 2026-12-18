import { NextResponse } from 'next/server';
import { aksesAdmin, kelasDalamCakupan } from '@/lib/adminApi';
import { idDariUrl, normalSiswa, objekBody, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

const GALAT_UNIK_SISWA = { nis: 'NIS sudah dipakai siswa lain.', nisn: 'NISN sudah dipakai siswa lain.' };
const PESAN_SUDAH_UJIAN = 'Siswa ini sudah pernah ikut ujian. Ubah statusnya menjadi Pindah, Keluar, atau Lulus.';

/** Mengubah data siswa. Password tidak ikut berubah walaupun tanggal lahir diubah. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdmin();
    const id = idDariUrl((await params).id);
    const lama = await prisma.siswa.findUnique({ where: { id } });
    if (!lama) throw new GalatApi(404, 'Siswa tidak ditemukan.');
    await kelasDalamCakupan(a.grupIds, lama.kelasId);
    const data = normalSiswa(objekBody(await req.json().catch(() => null)));
    if (data.kelasId !== lama.kelasId) await kelasDalamCakupan(a.grupIds, data.kelasId);

    const perbarui = prisma.siswa.update({ where: { id }, data });
    // Siswa yang tidak lagi AKTIF kehilangan sesi login aktifnya, dalam transaksi yang sama.
    if (lama.status === 'AKTIF' && data.status !== 'AKTIF') {
      await prisma.$transaction([perbarui, prisma.sesiLogin.updateMany({ where: { akunTipe: 'SISWA', akunId: id, aktif: true }, data: { aktif: false } })]);
    } else {
      await perbarui;
    }
    await catatLog({ kode: 'MASTER_DIUBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'siswa', id, nama: data.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, GALAT_UNIK_SISWA));
  }
}

/** Menghapus siswa yang belum pernah ikut ujian. Yang sudah ikut cukup diubah statusnya. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdmin();
    const id = idDariUrl((await params).id);
    const siswa = await prisma.siswa.findUnique({ where: { id }, include: { _count: { select: { peserta: true } } } });
    if (!siswa) throw new GalatApi(404, 'Siswa tidak ditemukan.');
    await kelasDalamCakupan(a.grupIds, siswa.kelasId);
    if (siswa._count.peserta > 0) throw new GalatApi(409, PESAN_SUDAH_UJIAN);
    await prisma.$transaction([prisma.sesiLogin.deleteMany({ where: { akunTipe: 'SISWA', akunId: id } }), prisma.siswa.delete({ where: { id } })]);
    await catatLog({ kode: 'MASTER_DIHAPUS', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'siswa', id, nama: siswa.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, {}, PESAN_SUDAH_UJIAN));
  }
}
