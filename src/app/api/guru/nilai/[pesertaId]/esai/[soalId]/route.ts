import { NextResponse } from 'next/server';
import { mengampuKelas } from '@/lib/aturanPenugasan';
import { prisma } from '@/lib/db';
import { aksesGuru, jawabGalatApi } from '@/lib/guruApi';
import { kunciNilaiKelas, PESAN_NILAI_TERKUNCI } from '@/lib/kunciNilai';
import { catatLog, konteksDari } from '@/lib/log';
import { gantiPoinEsai, validasiPoinEsai } from '@/lib/penilaian';

type Ctx = { params: Promise<{ pesertaId: string; soalId: string }> };

/**
 * Koreksi per nomor (NILAI-04, NILAI-07): simpan poin SATU soal esai seorang siswa tanpa menyentuh poin soal lain,
 * Nilai Akhir, maupun catatan. Body: { poin: number | null }; null = kosongkan (belum dinilai).
 */
export async function PUT(req: Request, { params }: Ctx) {
  try {
    const { guru } = await aksesGuru();
    const { pesertaId, soalId } = await params;
    const id = Number(pesertaId);
    const p = await prisma.pesertaSesi.findUnique({ where: { id }, include: { siswa: true, sesi: { include: { paket: true } } } });
    // Hak & syarat sama dengan simpan nilai per siswa (PUT /api/guru/nilai/[pesertaId]).
    if (!p || !mengampuKelas(guru.penugasan, p.siswa.kelasId, p.sesi.paket.mapelId)) {
      return NextResponse.json({ pesan: 'Tidak berhak menilai siswa ini.' }, { status: 403 });
    }
    if (!p.sesi.ditutupAt) return NextResponse.json({ pesan: 'Koreksi dibuka setelah sesi ditutup.' }, { status: 409 });
    if (await kunciNilaiKelas(p.sesi, p.siswa.kelasId)) return NextResponse.json({ pesan: PESAN_NILAI_TERKUNCI }, { status: 409 });
    const soal = await prisma.soal.findFirst({ where: { id: Number(soalId), paketId: p.sesi.paketId, tipe: 'ESAI' } });
    if (!soal) return NextResponse.json({ pesan: 'Soal esai tidak ditemukan di paket ini.' }, { status: 404 });
    const b = await req.json().catch(() => null);
    const v = validasiPoinEsai(b?.poin, soal.bobot);
    if (!v.ok) return NextResponse.json({ pesan: v.pesan }, { status: 400 });
    const poin = v.poin;

    // Baca-ubah-tulis dalam satu transaksi agar poin soal lain yang baru saja disimpan tidak tertimpa.
    const hasil = await prisma.$transaction(async (tx) => {
      const nilai = await tx.nilai.findUnique({ where: { pesertaId: id } });
      const { poinEsai, lama } = gantiPoinEsai(nilai?.poinEsai, soal.id, poin);
      if (lama === poin) return { lama, versi: nilai?.updatedAt ?? null, berubah: false };
      const baru = await tx.nilai.upsert({
        where: { pesertaId: id },
        create: { pesertaId: id, poinEsai, diisiOleh: guru.nama },
        update: { poinEsai, diisiOleh: guru.nama },
      });
      return { lama, versi: baru.updatedAt, berubah: true };
    });
    if (hasil.berubah) {
      await catatLog({
        kode: 'POIN_ESAI_DIUBAH',
        aktorTipe: 'GURU',
        aktorId: guru.id,
        pesertaId: id,
        sesiId: p.sesiId,
        data: { guru: guru.nama, nomor: soal.nomor, lama: hasil.lama, baru: poin },
        ctx: konteksDari(req),
      });
    }
    return NextResponse.json({ ok: true, poin, versi: hasil.versi?.toISOString() ?? null });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
