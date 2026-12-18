import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { aksesAdmin, kelasDalamCakupan } from '@/lib/adminApi';
import { normalSiswa, objekBody, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

const GALAT_UNIK_SISWA = { nis: 'NIS sudah dipakai siswa lain.', nisn: 'NISN sudah dipakai siswa lain.' };

/** Menambah siswa. Password awal adalah tanggal lahir (YYYYMMDD), sesuai keputusan pemilik proyek. */
export async function POST(req: Request) {
  try {
    const a = await aksesAdmin();
    const data = normalSiswa(objekBody(await req.json().catch(() => null)));
    await kelasDalamCakupan(a.grupIds, data.kelasId);
    const siswa = await prisma.siswa.create({ data: { ...data, passwordHash: await bcrypt.hash(data.tglLahir, 10), passwordTeks: data.tglLahir } });
    await catatLog({ kode: 'MASTER_DITAMBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'siswa', id: siswa.id, nama: siswa.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ id: siswa.id });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, GALAT_UNIK_SISWA));
  }
}
