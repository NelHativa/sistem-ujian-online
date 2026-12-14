import { NextResponse } from 'next/server';
import { hasilTokenSalah, pesanTokenSalah, pesanTokenTerkunci, tokenTerkunci } from '@/lib/batasToken';
import { prisma } from '@/lib/db';
import { GalatUjian, jawabGalat, konteksUjian } from '@/lib/ujianSiswa';

/**
 * Masukkan token ujian. Captcha kedua diganti batas percobaan per peserta (Jo #6),
 * dan token benar/salah tidak lagi dicatat di log aktivitas (Jo #5).
 */
export async function POST(req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const { sesiId } = await params;
    const k = await konteksUjian(Number(sesiId));
    if (k.langkah !== 'TOKEN') {
      if (k.langkah === 'KONFIRMASI' || k.langkah === 'MENUNGGU' || k.langkah === 'KERJAKAN') return NextResponse.json({ ok: true });
      throw new GalatUjian(409, 'Ujian tidak dapat dimasuki saat ini.');
    }
    const now = k.now.getTime();
    const ditolak = (terkunciSampai: number) =>
      NextResponse.json(
        {
          pesan: pesanTokenTerkunci(terkunciSampai, now),
          kode: 'TOKEN_TERKUNCI',
          tokenTerkunciSampai: new Date(terkunciSampai).toISOString(),
          serverNow: k.now.toISOString(),
        },
        { status: 429 },
      );
    // Diperiksa sebelum mencocokkan token: selama terkunci, token benar pun ditolak agar tidak bisa ditebak.
    const kunciLama = k.peserta.tokenTerkunciSampai?.getTime() ?? null;
    if (kunciLama != null && tokenTerkunci(kunciLama, now)) return ditolak(kunciLama);

    const body = await req.json().catch(() => ({}));
    const token = String(body.token ?? '').trim();
    // Baca token terbaru dari DB: token lama langsung tidak berlaku setelah diubah admin (SESI-05).
    const sesi = await prisma.sesiUjian.findUniqueOrThrow({ where: { id: k.sesi.id }, select: { token: true } });
    if (token !== sesi.token) {
      // Increment atomik agar permintaan bersamaan tetap terhitung semua.
      const { percobaanToken } = await prisma.pesertaSesi.update({
        where: { id: k.peserta.id },
        data: { percobaanToken: { increment: 1 } },
        select: { percobaanToken: true },
      });
      const hasil = hasilTokenSalah(percobaanToken, now);
      if (!hasil.terkunci) return NextResponse.json({ pesan: pesanTokenSalah(hasil.sisaPercobaan), sisaPercobaan: hasil.sisaPercobaan }, { status: 400 });
      // Batas tercapai: kunci token dan mulai hitungan baru setelah kunci berakhir.
      await prisma.pesertaSesi.update({
        where: { id: k.peserta.id },
        data: { percobaanToken: 0, tokenTerkunciSampai: new Date(hasil.terkunciSampai) },
      });
      return ditolak(hasil.terkunciSampai);
    }
    await prisma.pesertaSesi.update({
      where: { id: k.peserta.id },
      data: { tokenLoginId: k.login.sesiLogin.id, percobaanToken: 0, tokenTerkunciSampai: null },
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jawabGalat(e);
  }
}
