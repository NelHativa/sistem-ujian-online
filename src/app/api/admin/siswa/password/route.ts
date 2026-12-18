import { NextResponse } from 'next/server';
import { aksesAdmin } from '@/lib/adminApi';
import { MAKS_ID_PASSWORD } from '@/lib/dataMasterTampilan';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { idSah } from '@/lib/idParam';

/**
 * Password terbaca siswa untuk toggle "Tampilkan password" di Data master (Raka #9). Halaman tidak mengirim password; klien mengambilnya
 * di sini hanya setelah toggle dinyalakan. `ids` dipisah koma, maks 50. Siswa di luar grup admin diabaikan (tidak muncul di hasil).
 * Nilai null berarti belum tercatat. Tidak boleh di-cache, dan tidak dicatat di log.
 */
export async function GET(req: Request) {
  try {
    const a = await aksesAdmin();
    const mentah = (new URL(req.url).searchParams.get('ids') ?? '').split(',').filter((s) => s !== '');
    const ids = [...new Set(mentah.map(Number))];
    if (ids.length === 0 || ids.length > MAKS_ID_PASSWORD || !ids.every(idSah)) throw new GalatApi(400, `Isi ids dengan 1–${MAKS_ID_PASSWORD} id siswa yang sah.`);
    const baris = await prisma.siswa.findMany({
      where: { id: { in: ids }, kelas: { grupId: { in: a.grupIds } } },
      select: { id: true, passwordTeks: true },
    });
    const password: Record<number, string | null> = {};
    for (const b of baris) password[b.id] = b.passwordTeks;
    return NextResponse.json({ password }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
