import { NextResponse } from 'next/server';
import { mengampuKelas } from '@/lib/aturanPenugasan';
import { PESAN_RINCIAN_DIHAPUS } from '@/lib/aturanPurge';
import { prisma } from '@/lib/db';
import { jawabGalatApi } from '@/lib/galatApi';
import { aksesGuru } from '@/lib/guruApi';
import { idDariUrl } from '@/lib/idParam';
import { kunciNilaiKelas, kunciRincianSesi, PESAN_NILAI_TERKUNCI } from '@/lib/kunciNilai';
import { konteksDari, tulisLog } from '@/lib/log';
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
    const id = idDariUrl(pesertaId, 'Peserta tidak ditemukan.');
    const idSoal = idDariUrl(soalId, 'Soal tidak ditemukan.');
    const p = await prisma.pesertaSesi.findUnique({ where: { id }, include: { sesi: { include: { paket: true } } } });
    // Hak & syarat sama dengan simpan nilai per siswa (PUT /api/guru/nilai/[pesertaId]).
    if (!p || !mengampuKelas(guru.penugasan, p.kelasId, p.sesi.paket.mapelId)) {
      return NextResponse.json({ pesan: 'Tidak berhak menilai siswa ini.' }, { status: 403 });
    }
    if (!p.sesi.ditutupAt) return NextResponse.json({ pesan: 'Koreksi dibuka setelah sesi ditutup.' }, { status: 409 });
    if (p.sesi.rincianDihapusAt) return NextResponse.json({ pesan: PESAN_RINCIAN_DIHAPUS }, { status: 409 });
    if (await kunciNilaiKelas(p.sesi, p.kelasId)) return NextResponse.json({ pesan: PESAN_NILAI_TERKUNCI }, { status: 409 });
    const soal = await prisma.soal.findFirst({ where: { id: idSoal, paketId: p.sesi.paketId, tipe: 'ESAI' } });
    if (!soal) return NextResponse.json({ pesan: 'Soal esai tidak ditemukan di paket ini.' }, { status: 404 });
    const b = await req.json().catch(() => null);
    const v = validasiPoinEsai(b?.poin, soal.bobot);
    if (!v.ok) return NextResponse.json({ pesan: v.pesan }, { status: 400 });
    const poin = v.poin;

    // Baca-ubah-tulis dalam satu transaksi agar poin soal lain yang baru saja disimpan tidak tertimpa.
    const versi = await prisma.$transaction(async (tx) => {
      await kunciRincianSesi(tx, p.sesiId);
      const nilai = await tx.nilai.findUnique({ where: { pesertaId: id } });
      const { poinEsai, lama } = gantiPoinEsai(nilai?.poinEsai, soal.id, poin);
      if (lama === poin) return nilai?.updatedAt ?? null;
      const baru = await tx.nilai.upsert({
        where: { pesertaId: id },
        create: { pesertaId: id, poinEsai, diisiOleh: guru.nama },
        update: { poinEsai, diisiOleh: guru.nama },
      });
      // Di transaksi yang sama: log yang ditulis sesudahnya bisa muncul lagi di sesi yang baru saja dipurge.
      await tulisLog(tx, {
        kode: 'POIN_ESAI_DIUBAH',
        aktorTipe: 'GURU',
        aktorId: guru.id,
        pesertaId: id,
        sesiId: p.sesiId,
        data: { guru: guru.nama, nomor: soal.nomor, lama, baru: poin },
        ctx: konteksDari(req),
      });
      return baru.updatedAt;
    });
    return NextResponse.json({ ok: true, poin, versi: versi?.toISOString() ?? null });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
