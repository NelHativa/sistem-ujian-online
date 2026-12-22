import { StatusBeritaAcara } from '@prisma/client';
import { NextResponse } from 'next/server';
import { alasanTolakFinal, alasanTolakSimpan, BATAS_CATATAN, BATAS_RUANG, parseRekap, rekapKehadiran } from '@/lib/beritaAcara';
import { prisma } from '@/lib/db';
import { GalatApi, bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { idDariUrl } from '@/lib/idParam';
import { catatLog, konteksDari } from '@/lib/log';
import { dataPantau } from '@/lib/pantau';
import { aksesSesiPengawas } from '@/lib/pengawas';
import { getPengaturan } from '@/lib/settings';
import { faseSesi, toleransiSesi } from '@/lib/waktu';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ sesiId: string }> };

async function rekapTerkini(sesiId: number) {
  return rekapKehadiran((await dataPantau(sesiId)).baris);
}

/** Berita acara sesi. Rekap kehadiran selalu dihitung server; setelah final, rekap yang tersimpan dipakai. */
export async function GET(_req: Request, { params }: Params) {
  try {
    const { sesi } = await aksesSesiPengawas(idDariUrl((await params).sesiId, 'Sesi tidak ditemukan.'));
    const ba = sesi.beritaAcara;
    const rekap = ba?.status === 'FINAL' ? parseRekap(ba.rekap) : await rekapTerkini(sesi.id);
    return NextResponse.json({
      status: ba?.status ?? 'BELUM',
      // Raka #12: selama pengawas belum menyimpan, isian ruang diisi dari ruang yang ditetapkan admin.
      ruang: ba ? ba.ruang : (sesi.ruang ?? ''),
      catatan: ba?.catatan ?? '',
      finalAt: ba?.finalAt?.toISOString() ?? null,
      fase: faseSesi(sesi, toleransiSesi(sesi, await getPengaturan())),
      rekap,
    });
  } catch (e) {
    return jawabGalatApi(e);
  }
}

/** Simpan draf (ruang & catatan) atau finalkan (`{ final: true }`). Final mengunci berita acara. */
export async function PUT(req: Request, { params }: Params) {
  try {
    const { guru, sesi } = await aksesSesiPengawas(idDariUrl((await params).sesiId, 'Sesi tidak ditemukan.'));
    const b = await bacaBodyJson(req);
    const statusLama = sesi.beritaAcara?.status ?? 'DRAF';
    const tolakSimpan = alasanTolakSimpan(statusLama);
    if (tolakSimpan) throw new GalatApi(409, tolakSimpan);
    const final = b.final === true;
    if (final) {
      const tolak = alasanTolakFinal(faseSesi(sesi, toleransiSesi(sesi, await getPengaturan())), statusLama);
      if (tolak) throw new GalatApi(409, tolak);
    }
    const ruang = String(b.ruang ?? '').trim().slice(0, BATAS_RUANG);
    const catatan = String(b.catatan ?? '').trim().slice(0, BATAS_CATATAN);
    if (final && !ruang) throw new GalatApi(400, 'Isi nama ruang terlebih dahulu.');
    const rekap = await rekapTerkini(sesi.id);
    const data = { ruang, catatan, rekap, diisiOlehId: guru.id, ...(final ? { status: StatusBeritaAcara.FINAL, finalAt: new Date() } : {}) };
    await prisma.beritaAcara.upsert({ where: { sesiId: sesi.id }, create: { sesiId: sesi.id, ...data }, update: data });
    await catatLog({
      kode: final ? 'BERITA_ACARA_FINAL' : 'BERITA_ACARA_DISIMPAN',
      aktorTipe: 'GURU',
      aktorId: guru.id,
      sesiId: sesi.id,
      data: { pengawas: guru.nama, ruang },
      ctx: konteksDari(req),
    });
    return NextResponse.json({ ok: true, pesan: final ? 'Berita acara difinalkan dan dikunci.' : 'Draf berita acara disimpan.' });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
