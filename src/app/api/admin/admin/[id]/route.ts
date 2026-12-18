import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { resetPasswordAdmin, ubahAdmin, ubahStatusAdmin } from '@/lib/akunAdmin';
import { idDariUrl, normalAdmin, objekBody, PESAN_BUKAN_UTAMA_ADMIN } from '@/lib/dataMaster';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';

/**
 * Mengelola satu akun admin (Raka #9), hanya Admin Utama. `aksi`: UBAH (nama, peran, grup), AKTIFKAN, NONAKTIFKAN, RESET_PASSWORD.
 * Tidak ada hapus akun. Admin tidak bisa menonaktifkan, menurunkan, atau mereset akunnya sendiri, dan harus selalu tersisa satu Admin Utama aktif.
 * Password hasil reset hanya ada di respons ini (tidak disimpan sebagai teks, tidak masuk log).
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_ADMIN);
    const id = idDariUrl((await params).id);
    const isian = objekBody(await req.json().catch(() => null));
    const ctx = konteksDari(req);
    const aktor = { aktorTipe: 'ADMIN', aktorId: a.admin.id, ctx } as const;

    switch (isian.aksi) {
      case 'UBAH': {
        const data = normalAdmin(isian, false);
        const admin = await ubahAdmin(id, a.admin.id, data);
        await catatLog({ kode: 'MASTER_DIUBAH', ...aktor, data: { entitas: 'admin', id, username: admin.username, nama: admin.nama, peran: admin.peran, grupIds: data.grupIds } });
        return NextResponse.json({ ok: true });
      }
      case 'AKTIFKAN':
      case 'NONAKTIFKAN': {
        const aktif = isian.aksi === 'AKTIFKAN';
        const { nama, sesiDiakhiri } = await ubahStatusAdmin(id, a.admin.id, aktif);
        await catatLog({ kode: 'MASTER_DIUBAH', ...aktor, data: { entitas: 'admin', id, nama, aksi: isian.aksi, sesiDiakhiri } });
        return NextResponse.json({ ok: true });
      }
      case 'RESET_PASSWORD': {
        const { nama, password, sesiDiakhiri } = await resetPasswordAdmin(id, a.admin.id);
        await catatLog({ kode: 'PASSWORD_DIRESET', ...aktor, data: { tipe: 'ADMIN', id, nama, sesiDiakhiri } });
        return NextResponse.json({ ok: true, password }, { headers: { 'Cache-Control': 'no-store' } });
      }
      default:
        throw new GalatApi(400, 'Aksi tidak dikenal.');
    }
  } catch (e) {
    return jawabGalatApi(e);
  }
}
