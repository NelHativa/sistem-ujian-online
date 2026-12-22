import { NextResponse } from 'next/server';
import { aturDurasiUnggah, resetLoginPeserta, type PelakuSesi } from '@/lib/aksiSesi';
import { GalatApi, bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { idDariUrl } from '@/lib/idParam';
import { konteksDari } from '@/lib/log';
import { aksesSesiPengawas } from '@/lib/pengawas';

/**
 * Tindakan guru pengawas: reset login siswa (mis. pindah perangkat) dan durasi unggah foto hitungan per sesi (Jo #2).
 * Implementasinya sama dengan tindakan admin (P3-36, aksiSesi.ts). Paksa kumpul, token, jam, dan pengawas tetap wewenang admin.
 */
export async function POST(req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const { guru, sesi } = await aksesSesiPengawas(idDariUrl((await params).sesiId, 'Sesi tidak ditemukan.'));
    const b = await bacaBodyJson(req);
    const pelaku: PelakuSesi = { aktor: { aktorTipe: 'GURU', aktorId: guru.id, ctx: konteksDari(req) }, nama: { pengawas: guru.nama } };

    switch (b.aksi) {
      case 'RESET_LOGIN':
        return NextResponse.json({ ok: true, pesan: await resetLoginPeserta(sesi.id, b.pesertaId, pelaku) });
      case 'ATUR_DURASI_UNGGAH':
        return NextResponse.json({ ok: true, pesan: await aturDurasiUnggah(sesi, b.menit, pelaku) });
      default:
        throw new GalatApi(403, 'Tindakan ini hanya dapat dilakukan admin.');
    }
  } catch (e) {
    return jawabGalatApi(e);
  }
}
