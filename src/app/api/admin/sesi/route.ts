import { NextResponse } from 'next/server';
import { aksesAdmin, aksesSesiInduk } from '@/lib/adminApi';
import { prisma } from '@/lib/db';
import { bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { konteksDari } from '@/lib/log';
import { PILIHAN_TX_SESI, bacaIsianReguler, bacaIsianSusulan, buatSesiReguler, buatSesiSusulan } from '@/lib/sesiAdmin';
import { getPengaturan } from '@/lib/settings';

/** Membuat sesi ujian Reguler (SESI-01) atau Susulan (SUS-01..03). Aturannya di sesiAdmin.ts. */
export async function POST(req: Request) {
  try {
    const { admin, grupIds } = await aksesAdmin();
    const b = await bacaBodyJson(req);
    const pelaku = { admin, grupIds, ctx: konteksDari(req) };
    const pengaturan = await getPengaturan();
    const now = new Date();
    if (b.tipe === 'SUSULAN') {
      const isian = bacaIsianSusulan(b, pengaturan, now);
      // Susulan dari sesi yang juga susulan tetap menunjuk sesi Reguler induknya (idInduk).
      const { sesi: induk } = await aksesSesiInduk(Number(b.sesiIndukId));
      const sesi = await prisma.$transaction((tx) => buatSesiSusulan(tx, induk, isian, pelaku), PILIHAN_TX_SESI);
      return NextResponse.json({ id: sesi.id });
    }
    const isian = bacaIsianReguler(b, pengaturan, now);
    const sesi = await prisma.$transaction((tx) => buatSesiReguler(tx, isian, pelaku), PILIHAN_TX_SESI);
    return NextResponse.json({ id: sesi.id });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
