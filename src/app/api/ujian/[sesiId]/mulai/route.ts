import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { GalatApi } from '@/lib/galatApi';
import { catatLog, konteksDari } from '@/lib/log';
import { ringkasPerangkat } from '@/lib/perangkat';
import { jawabGalat, konteksUjian } from '@/lib/ujianSiswa';
import { statusKehadiran } from '@/lib/waktu';

export async function POST(req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const { sesiId } = await params;
    const ctx = konteksDari(req);
    const k = await konteksUjian(Number(sesiId));
    if (k.langkah === 'KERJAKAN') return NextResponse.json({ ok: true });
    // WAKTU-05: di ruang tunggu soal belum terbuka; klien mencoba lagi saat jam mulai tiba.
    // BELUM_MULAI: ruang tunggu belum dibuka lagi karena jam mulai diundur admin (Raka #10); klien mengambil jadwal terbaru.
    if (k.langkah === 'BELUM_MULAI') throw new GalatApi(409, 'Ujian belum dimulai. Jam mulai sesi ini sudah diubah.', 'BELUM_MULAI');
    if (k.langkah === 'MENUNGGU') throw new GalatApi(409, 'Ujian belum dimulai. Soal terbuka otomatis tepat pada jam mulai.', 'BELUM_MULAI');
    if (k.langkah !== 'KONFIRMASI') throw new GalatApi(409, 'Ujian tidak dapat dimulai saat ini.');
    // ABS-01: siswa yang sudah menunggu di ruang tunggu sebelum jam mulai tetap HADIR (Konsep Jo 15 Des 2026).
    const kehadiran = statusKehadiran(k.sesi.mulai, k.sesi.batasTerlambatMenit, k.now, k.peserta.masukRuangTungguAt);
    await prisma.pesertaSesi.update({
      where: { id: k.peserta.id },
      data: { jamMasuk: k.now, kehadiran, perangkat: ringkasPerangkat(ctx.ua), lastSeen: k.now },
    });
    await catatLog({
      kode: 'MASUK_UJIAN',
      aktorTipe: 'SISWA',
      aktorId: k.login.siswa.id,
      pesertaId: k.peserta.id,
      sesiId: k.sesi.id,
      data: { kehadiran },
      ctx,
    });
    return NextResponse.json({ ok: true, kehadiran });
  } catch (e) {
    return jawabGalat(e);
  }
}
