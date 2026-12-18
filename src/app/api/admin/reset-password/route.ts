import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { aksesAdmin } from '@/lib/adminApi';
import { kelasIdsAdmin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { idSah } from '@/lib/idParam';
import { catatLog, konteksDari } from '@/lib/log';
import { getPengaturan } from '@/lib/settings';

/**
 * Admin mengembalikan password siswa/guru ke tanggal lahir (YYYYMMDD) bila pemilik akun lupa.
 * Admin Grup hanya untuk siswa di grupnya; password guru hanya dapat direset Admin Utama.
 */
export async function POST(req: Request) {
  try {
    const a = await aksesAdmin();
    if (!(await getPengaturan()).gantiPasswordAktif) throw new GalatApi(403, 'Fitur ganti password sedang dinonaktifkan.');
    const b = await req.json().catch(() => ({}));
    const id = Number(b.id);
    if (!idSah(id)) throw new GalatApi(400, 'Permintaan tidak valid.');

    // Sesi login aktif ikut diakhiri dalam transaksi yang sama, supaya pemilik akun keluar dari semua perangkat dan harus memakai password baru.
    let nama: string;
    let sesiDiakhiri: number;
    if (b.tipe === 'SISWA') {
      const s = await prisma.siswa.findUnique({ where: { id } });
      if (!s) throw new GalatApi(404, 'Siswa tidak ditemukan.');
      if (!(await kelasIdsAdmin(a.grupIds)).includes(s.kelasId)) throw new GalatApi(403, 'Siswa ini di luar grup Anda.');
      // harusGantiPassword tidak diubah untuk siswa: kebijakan siswa diputuskan bersama fitur kartu peserta/password awal acak (Raka #9),
      // karena memaksa ratusan siswa mengganti password pada hari ujian berisiko.
      const [, akhir] = await prisma.$transaction([
        prisma.siswa.update({ where: { id }, data: { passwordHash: await bcrypt.hash(s.tglLahir, 10), passwordTeks: s.tglLahir } }),
        prisma.sesiLogin.updateMany({ where: { akunTipe: 'SISWA', akunId: id, aktif: true }, data: { aktif: false } }),
      ]);
      sesiDiakhiri = akhir.count;
      nama = s.nama;
    } else if (b.tipe === 'GURU') {
      if (a.admin.peran !== 'UTAMA') throw new GalatApi(403, 'Hanya Admin Utama yang dapat mereset password guru.');
      const g = await prisma.guru.findUnique({ where: { id } });
      if (!g) throw new GalatApi(404, 'Guru tidak ditemukan.');
      const [, akhir] = await prisma.$transaction([
        prisma.guru.update({ where: { id }, data: { passwordHash: await bcrypt.hash(g.tglLahir, 10), passwordTeks: g.tglLahir, harusGantiPassword: true } }),
        prisma.sesiLogin.updateMany({ where: { akunTipe: 'GURU', akunId: id, aktif: true }, data: { aktif: false } }),
      ]);
      sesiDiakhiri = akhir.count;
      nama = g.nama;
    } else {
      throw new GalatApi(400, 'Permintaan tidak valid.');
    }

    await catatLog({ kode: 'PASSWORD_DIRESET', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { tipe: b.tipe, id, nama, sesiDiakhiri }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
