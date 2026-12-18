import { NextResponse } from 'next/server';
import { tambahAdmin } from '@/lib/akunAdmin';
import { aksesAdminUtama } from '@/lib/adminApi';
import { normalAdmin, objekBody, PESAN_BUKAN_UTAMA_ADMIN, terjemahkanGalatPrisma } from '@/lib/dataMaster';
import { jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

/**
 * Menambah akun admin (Raka #9). Password awal acak dibuat server dan dikembalikan SEKALI di respons ini; tidak disimpan sebagai
 * teks dan tidak masuk log. Akun wajib mengganti password saat login pertama. Hanya Admin Utama.
 */
export async function POST(req: Request) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_ADMIN);
    const data = normalAdmin(objekBody(await req.json().catch(() => null)), true);
    const { admin, password } = await tambahAdmin(data);
    await catatLog({
      kode: 'MASTER_DITAMBAH',
      aktorTipe: 'ADMIN',
      aktorId: a.admin.id,
      data: { entitas: 'admin', id: admin.id, username: admin.username, nama: admin.nama, peran: admin.peran, grupIds: data.grupIds },
      ctx: konteksDari(req),
    });
    return NextResponse.json({ id: admin.id, username: admin.username, password }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, { username: 'Username sudah dipakai admin lain.' }));
  }
}
