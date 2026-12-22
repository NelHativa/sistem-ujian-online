import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { GalatApi } from '@/lib/galatApi';
import { idSah } from '@/lib/idParam';
import { bacaLampiran, hapusLampiran } from '@/lib/penyimpanan';
import { PESAN_UNGGAH_DITUTUP, durasiUnggahEfektif, responsLampiran, statusUnggah } from '@/lib/unggahFoto';
import { jawabGalat, konteksUjian } from '@/lib/ujianSiswa';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ sesiId: string; id: string }> };

/** Lampiran milik peserta yang sedang login; 404 bila bukan miliknya (Jo #2). */
async function lampiranSendiri({ params }: Params) {
  const p = await params;
  const k = await konteksUjian(Number(p.sesiId));
  const id = Number(p.id); // P3-15: id yang tidak sah langsung 404, tidak diteruskan ke Prisma.
  const lampiran = idSah(id) ? await prisma.lampiranHitungan.findFirst({ where: { id, pesertaId: k.peserta.id } }) : null;
  if (!lampiran) throw new GalatApi(404, 'File tidak ditemukan.');
  return { k, lampiran };
}

export async function GET(_req: Request, ctx: Params) {
  try {
    const { k, lampiran } = await lampiranSendiri(ctx);
    const isi = await bacaLampiran(k.sesi.id, lampiran.namaFile);
    if (!isi) throw new GalatApi(404, 'File tidak ditemukan di penyimpanan.');
    return responsLampiran(lampiran, isi);
  } catch (e) {
    return jawabGalat(e);
  }
}

/** Hapus lampiran sendiri, hanya selama jendela unggah masih terbuka (Jo #2). Tidak dicatat di log (log siswa minimal). */
export async function DELETE(_req: Request, ctx: Params) {
  try {
    const { k, lampiran } = await lampiranSendiri(ctx);
    const { menit } = durasiUnggahEfektif(k.sesi.durasiUnggahMenit, k.t.durasiUnggahFotoMenit);
    if (statusUnggah({ jamKumpul: k.peserta.jamKumpul, selesai: k.sesi.selesai, menit, now: k.now }) !== 'TERBUKA') {
      throw new GalatApi(409, PESAN_UNGGAH_DITUTUP, 'UNGGAH_DITUTUP');
    }
    await prisma.lampiranHitungan.delete({ where: { id: lampiran.id } });
    await hapusLampiran(k.sesi.id, lampiran.namaFile);
    return NextResponse.json({ ok: true, serverNow: new Date().toISOString() });
  } catch (e) {
    return jawabGalat(e);
  }
}
