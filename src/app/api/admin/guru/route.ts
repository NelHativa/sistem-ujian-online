import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { normalGuru, objekBody, PESAN_BUKAN_UTAMA_GURU, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

const GALAT_UNIK_GURU = { nomorInduk: 'Nomor induk sudah dipakai guru lain.' };

/**
 * Menambah guru. Password awal adalah tanggal lahir (YYYYMMDD), dan guru wajib menggantinya saat login pertama.
 * Hanya Admin Utama.
 */
export async function POST(req: Request) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_GURU);
    const data = normalGuru(objekBody(await req.json().catch(() => null)));
    const guru = await prisma.guru.create({ data: { ...data, passwordHash: await bcrypt.hash(data.tglLahir, 10), passwordTeks: data.tglLahir, harusGantiPassword: true } });
    await catatLog({ kode: 'MASTER_DITAMBAH', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { entitas: 'guru', id: guru.id, nama: guru.nama }, ctx: konteksDari(req) });
    return NextResponse.json({ id: guru.id });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, GALAT_UNIK_GURU));
  }
}
