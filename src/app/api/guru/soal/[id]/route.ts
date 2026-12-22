import { NextResponse } from 'next/server';
import { perluNyalakanFoto, rencanaNomorUlang } from '@/lib/aturanSoal';
import { prisma } from '@/lib/db';
import { GalatApi, bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { aksesGuru, aksesPaket, normalSoal } from '@/lib/guruApi';
import { idDariUrl } from '@/lib/idParam';
import { kunciBarisPaket } from '@/lib/paket';

type Ctx = { params: Promise<{ id: string }> };

async function soalDanAkses(id: number) {
  // P3-17: tolak akun yang belum login atau wajib ganti password sebelum mencari soal, supaya ada-tidaknya id tidak bocor.
  const login = await aksesGuru();
  const soal = await prisma.soal.findUnique({ where: { id } });
  if (!soal) throw new GalatApi(404, 'Soal tidak ditemukan.');
  await aksesPaket(soal.paketId, true, login);
  return soal;
}

export async function PUT(req: Request, { params }: Ctx) {
  try {
    const id = idDariUrl((await params).id, 'Soal tidak ditemukan.');
    const soal = await soalDanAkses(id);
    const s = normalSoal(await bacaBodyJson(req));
    await prisma.$transaction([
      prisma.opsi.deleteMany({ where: { soalId: id } }),
      prisma.soal.update({
        where: { id },
        data: {
          tipe: s.tipe,
          teks: s.teks,
          bobot: s.bobot,
          hitungan: s.hitungan,
          pedoman: s.pedoman,
          gambar: s.gambar,
          opsi: { create: s.opsi.map((o, urutan) => ({ ...o, urutan })) },
        },
      }),
      // Saran #3: soal yang ditandai hitungan menyalakan sakelar foto paket, hanya bila masih mati.
      ...(perluNyalakanFoto([s]) ? [prisma.paketSoal.updateMany({ where: { id: soal.paketId, fotoHitungan: false }, data: { fotoHitungan: true } })] : []),
    ]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const id = idDariUrl((await params).id, 'Soal tidak ditemukan.');
    const soal = await soalDanAkses(id);
    // P3-49: hapus dan penomoran ulang dalam satu transaksi dengan baris paket terkunci.
    await prisma.$transaction(async (tx) => {
      await kunciBarisPaket(tx, soal.paketId);
      const { count } = await tx.soal.deleteMany({ where: { id } });
      if (!count) throw new GalatApi(404, 'Soal tidak ditemukan.'); // sudah dihapus permintaan lain
      const sisa = await tx.soal.findMany({ where: { paketId: soal.paketId }, select: { id: true, nomor: true }, orderBy: [{ nomor: 'asc' }, { id: 'asc' }] });
      for (const u of rencanaNomorUlang(sisa)) await tx.soal.update({ where: { id: u.id }, data: { nomor: u.nomor } });
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
