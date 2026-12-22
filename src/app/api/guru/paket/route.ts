import { NextResponse } from 'next/server';
import { mengajarMapel } from '@/lib/aturanPenugasan';
import { prisma } from '@/lib/db';
import { LABEL_JENIS_UJIAN } from '@/lib/format';
import { bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { aksesGuru } from '@/lib/guruApi';

export async function POST(req: Request) {
  try {
    const { guru } = await aksesGuru();
    const b = await bacaBodyJson(req);
    const mapelId = Number(b.mapelId);
    const tingkat = String(b.tingkat);
    const jenis = String(b.jenisUjian);
    if (!LABEL_JENIS_UJIAN[jenis]) return NextResponse.json({ pesan: 'Jenis ujian tidak valid.' }, { status: 400 });
    const boleh = mengajarMapel(guru.penugasan, mapelId, tingkat);
    if (!boleh) return NextResponse.json({ pesan: 'Anda tidak ditugaskan untuk mapel dan tingkat ini.' }, { status: 403 });
    const mapel = await prisma.mapel.findUniqueOrThrow({ where: { id: mapelId } });
    const p = await prisma.paketSoal.create({
      data: { judul: `${LABEL_JENIS_UJIAN[jenis]} ${mapel.nama} Kelas ${tingkat}`, mapelId, tingkat, jenisUjian: jenis, guruId: guru.id },
    });
    return NextResponse.json({ id: p.id });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
