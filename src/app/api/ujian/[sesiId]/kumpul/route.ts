import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { GalatApi } from '@/lib/galatApi';
import { dataLog, konteksDari } from '@/lib/log';
import { jawabGalat, konteksUjian } from '@/lib/ujianSiswa';
import { bolehKumpul } from '@/lib/waktu';

export async function POST(req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const { sesiId } = await params;
    const k = await konteksUjian(Number(sesiId));
    if (k.peserta.jamKumpul) return NextResponse.json({ ok: true, jamKumpul: k.peserta.jamKumpul.toISOString() });
    if (k.langkah !== 'KERJAKAN' || !bolehKumpul(k.fase)) throw new GalatApi(409, 'Ujian tidak dapat dikumpulkan saat ini.');
    // Update bersyarat: bila penjadwal atau admin sudah mengumpulkan lebih dulu, jawaban itu tidak ditimpa dan tidak dicatat lagi.
    // #17: aktivitas terakhir untuk Pantau diisi di update yang sama (seperti kumpulkanPeserta), dengan jam yang sama dengan lognya.
    const log = dataLog({ kode: 'KUMPUL_MANUAL', aktorTipe: 'SISWA', aktorId: k.login.siswa.id, pesertaId: k.peserta.id, sesiId: k.sesi.id, ctx: konteksDari(req) });
    const { count } = await prisma.pesertaSesi.updateMany({
      where: { id: k.peserta.id, jamKumpul: null },
      data: { jamKumpul: k.now, caraKumpul: 'MANUAL', sedangKeluarSejak: null, aktivitasKode: log.kode, aktivitasWaktu: log.waktu },
    });
    if (count === 1) {
      await prisma.logAktivitas.create({ data: log });
      return NextResponse.json({ ok: true, jamKumpul: k.now.toISOString() });
    }
    // P3-10: penjadwal (OTOMATIS) atau admin (PAKSA_ADMIN) sudah mengumpulkan lebih dulu, jadi kirim jam yang tersimpan di DB.
    const { jamKumpul } = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: k.peserta.id }, select: { jamKumpul: true } });
    return NextResponse.json({ ok: true, jamKumpul: (jamKumpul ?? k.now).toISOString() });
  } catch (e) {
    return jawabGalat(e);
  }
}
