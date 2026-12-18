import { NextResponse } from 'next/server';
import { aksesAdmin, kelasDalamCakupan } from '@/lib/adminApi';
import { normalPenugasan, objekBody, teksPenugasan, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

/**
 * Penugasan hanya punya satu kunci unik (gabungan guru, mapel, kelas), jadi kunci mana pun yang bentrok
 * berarti penugasan ini sudah ada. Nama kunci `guruId` dipilih karena nama constraint-nya memuat "guruId".
 */
const GALAT_UNIK_PENUGASAN = { guruId: 'Penugasan ini sudah ada.' };

/** Menambah penugasan guru ke mapel dan kelas. Admin Grup hanya bisa menambah untuk kelas dalam grupnya. */
export async function POST(req: Request) {
  try {
    const a = await aksesAdmin();
    const data = normalPenugasan(objekBody(await req.json().catch(() => null)));
    const guru = await prisma.guru.findUnique({ where: { id: data.guruId } });
    if (!guru) throw new GalatApi(404, 'Guru tidak ditemukan.');
    const mapel = await prisma.mapel.findUnique({ where: { id: data.mapelId } });
    if (!mapel) throw new GalatApi(404, 'Mapel tidak ditemukan.');
    const kelas = await kelasDalamCakupan(a.grupIds, data.kelasId);
    const penugasan = await prisma.penugasan.create({ data });
    await catatLog({
      kode: 'MASTER_DITAMBAH',
      aktorTipe: 'ADMIN',
      aktorId: a.admin.id,
      data: { entitas: 'penugasan', id: penugasan.id, nama: teksPenugasan(guru.nama, mapel.nama, kelas.nama) },
      ctx: konteksDari(req),
    });
    return NextResponse.json({ id: penugasan.id });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, GALAT_UNIK_PENUGASAN));
  }
}
