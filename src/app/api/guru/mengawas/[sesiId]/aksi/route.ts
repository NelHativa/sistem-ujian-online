import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/guruApi';
import { catatLog, konteksDari } from '@/lib/log';
import { aksesSesiPengawas } from '@/lib/pengawas';
import { getPengaturan } from '@/lib/settings';
import { bacaDurasiUnggah, durasiUnggahEfektif } from '@/lib/unggahFoto';

/**
 * Tindakan guru pengawas: reset login siswa (mis. pindah perangkat) dan durasi unggah foto hitungan per sesi (Jo #2).
 * Paksa kumpul dan perubahan token tetap wewenang admin.
 */
export async function POST(req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const { guru, sesi } = await aksesSesiPengawas(Number((await params).sesiId));
    const b = await req.json();
    const aktor = { aktorTipe: 'GURU' as const, aktorId: guru.id, sesiId: sesi.id, ctx: konteksDari(req) };

    switch (b.aksi) {
      case 'RESET_LOGIN': {
        const p = await prisma.pesertaSesi.findFirst({ where: { id: Number(b.pesertaId), sesiId: sesi.id }, include: { siswa: true } });
        if (!p) throw new GalatApi(404, 'Peserta tidak ditemukan.');
        await prisma.sesiLogin.updateMany({ where: { akunTipe: 'SISWA', akunId: p.siswaId, aktif: true }, data: { aktif: false } });
        await catatLog({ ...aktor, kode: 'RESET_LOGIN', pesertaId: p.id, data: { pengawas: guru.nama, siswa: p.siswa.nama } });
        return NextResponse.json({ ok: true, pesan: `Login ${p.siswa.nama} direset. Siswa dapat login di perangkat lain dan melanjutkan jawabannya.` });
      }
      case 'ATUR_DURASI_UNGGAH': {
        // Jo #2: durasi jendela unggah foto hitungan per sesi; null = kembali ke default global.
        const d = bacaDurasiUnggah(b.menit);
        if (!d.valid) throw new GalatApi(400, 'Durasi unggah harus bilangan bulat 1–120 menit.');
        await prisma.sesiUjian.update({ where: { id: sesi.id }, data: { durasiUnggahMenit: d.menit } });
        const efektif = durasiUnggahEfektif(d.menit, (await getPengaturan()).durasiUnggahFotoMenit);
        await catatLog({ ...aktor, kode: 'ATUR_DURASI_UNGGAH', data: { pengawas: guru.nama, lama: sesi.durasiUnggahMenit, baru: d.menit, menitEfektif: efektif.menit } });
        return NextResponse.json({
          ok: true,
          pesan: efektif.bawaan
            ? `Durasi unggah foto hitungan kembali ke default (${efektif.menit} menit setelah jam selesai).`
            : `Durasi unggah foto hitungan diatur ${efektif.menit} menit setelah jam selesai.`,
        });
      }
      default:
        throw new GalatApi(403, 'Tindakan ini hanya dapat dilakukan admin.');
    }
  } catch (e) {
    return jawabGalatApi(e);
  }
}
