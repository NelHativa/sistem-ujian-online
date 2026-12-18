import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { Peran, akunLoginPeran } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';
import { validasiPasswordBaru } from '@/lib/password';
import { getPengaturan } from '@/lib/settings';

/**
 * Hash baru dan `harusGantiPassword` kembali ke false dalam satu update. Siswa dan guru juga menyimpan teks biasa
 * (`passwordTeks`) karena admin menampilkannya di menu Data master. Admin tidak punya kolom itu.
 */
function updatePassword(peran: Peran, id: number, passwordHash: string, passwordTeks: string) {
  const data = { passwordHash, harusGantiPassword: false };
  if (peran === 'SISWA') return prisma.siswa.update({ where: { id }, data: { ...data, passwordTeks } });
  if (peran === 'GURU') return prisma.guru.update({ where: { id }, data: { ...data, passwordTeks } });
  return prisma.admin.update({ where: { id }, data });
}

/**
 * Pemilik akun mengganti password sendiri. Dibuka bila fitur dinyalakan Admin Utama, atau bila akun wajib ganti password
 * (supaya akun yang baru direset tidak terkunci ketika fitur dimatikan).
 */
export async function POST(req: Request) {
  try {
    const b = await req.json().catch(() => ({}));
    const peran = b.peran as Peran;
    if (!['SISWA', 'GURU', 'ADMIN'].includes(peran)) throw new GalatApi(400, 'Permintaan tidak valid.');
    const akun = await akunLoginPeran(peran);
    if (!akun) throw new GalatApi(401, 'Sesi login berakhir. Silakan login kembali.');
    if (!akun.harusGantiPassword && !(await getPengaturan()).gantiPasswordAktif) {
      throw new GalatApi(403, 'Fitur ganti password sedang dinonaktifkan.');
    }

    const lama = String(b.passwordLama ?? '');
    const baru = String(b.passwordBaru ?? '');
    if (!(await bcrypt.compare(lama, akun.passwordHash))) throw new GalatApi(400, 'Password lama salah.');
    const galat = validasiPasswordBaru(baru, peran);
    if (galat) throw new GalatApi(400, galat);
    if (await bcrypt.compare(baru, akun.passwordHash)) throw new GalatApi(400, 'Password baru tidak boleh sama dengan password lama.');

    // Sesi lain milik akun ini diakhiri, sesi yang dipakai untuk mengganti tetap hidup.
    await prisma.$transaction([
      updatePassword(peran, akun.id, await bcrypt.hash(baru, 10), baru),
      prisma.sesiLogin.updateMany({ where: { akunTipe: peran, akunId: akun.id, aktif: true, id: { not: akun.sesiId } }, data: { aktif: false } }),
    ]);
    await catatLog({ kode: 'PASSWORD_DIUBAH', aktorTipe: peran, aktorId: akun.id, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
