import { NextResponse } from 'next/server';
import { mengajarMapel } from '@/lib/aturanPenugasan';
import { prisma } from '@/lib/db';
import { LABEL_JENIS_UJIAN } from '@/lib/format';
import { jawabGalatApi } from '@/lib/galatApi';
import { aksesGuru } from '@/lib/guruApi';
import { idDariUrl } from '@/lib/idParam';
import { daftarTeks } from '@/lib/kolomJson';
import { catatLog, konteksDari } from '@/lib/log';

type Ctx = { params: Promise<{ id: string }> };

/**
 * Salin paket menjadi paket baru berstatus Draf milik guru yang menyalin: soal, opsi, kunci, bobot, gambar,
 * dan pengaturan paket ikut disalin. File gambar dipakai bersama (hanya nama file yang disalin).
 * Sumber yang boleh: paket sendiri apa pun statusnya, atau paket Final guru lain untuk mapel yang juga diajar.
 */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const { guru } = await aksesGuru();
    const id = idDariUrl((await params).id, 'Paket tidak ditemukan.');
    const sumber = await prisma.paketSoal.findUnique({
      where: { id },
      include: { soal: { include: { opsi: { orderBy: { urutan: 'asc' } } }, orderBy: { nomor: 'asc' } } },
    });
    const milikSendiri = sumber?.guruId === guru.id;
    const dariRekan = sumber?.status === 'FINAL' && mengajarMapel(guru.penugasan, sumber.mapelId);
    if (!sumber || (!milikSendiri && !dariRekan)) return NextResponse.json({ pesan: 'Paket tidak ditemukan.' }, { status: 404 });

    const b = await req.json().catch(() => ({}));
    const judul = String(b.judul ?? '').trim() || `${sumber.judul} (salinan)`;
    const tingkat = String(b.tingkat ?? sumber.tingkat);
    const jenis = String(b.jenisUjian ?? sumber.jenisUjian);
    if (judul.length > 120) return NextResponse.json({ pesan: 'Judul paket maksimal 120 karakter.' }, { status: 400 });
    if (!LABEL_JENIS_UJIAN[jenis]) return NextResponse.json({ pesan: 'Jenis ujian tidak valid.' }, { status: 400 });
    // Sama dengan membuat paket baru: guru harus ditugaskan pada mapel dan tingkat tujuan.
    if (!mengajarMapel(guru.penugasan, sumber.mapelId, tingkat)) {
      return NextResponse.json({ pesan: 'Anda tidak ditugaskan untuk mapel dan tingkat ini.' }, { status: 403 });
    }

    // Satu create bertingkat: paket, soal, dan opsi tersimpan atomik.
    const baru = await prisma.paketSoal.create({
      data: {
        judul,
        mapelId: sumber.mapelId,
        tingkat,
        jenisUjian: jenis,
        guruId: guru.id,
        acakSoal: sumber.acakSoal,
        acakOpsi: sumber.acakOpsi,
        pgkParsial: sumber.pgkParsial,
        fotoHitungan: sumber.fotoHitungan,
        soal: {
          create: sumber.soal.map((s) => ({
            nomor: s.nomor,
            tipe: s.tipe,
            teks: s.teks,
            gambar: daftarTeks(s.gambar),
            bobot: s.bobot,
            hitungan: s.hitungan,
            pedoman: s.pedoman,
            opsi: { create: s.opsi.map((o) => ({ teks: o.teks, urutan: o.urutan, benar: o.benar })) },
          })),
        },
      },
    });
    await catatLog({
      kode: 'PAKET_DISALIN',
      aktorTipe: 'GURU',
      aktorId: guru.id,
      data: { paketId: baru.id, dariPaketId: sumber.id, dariGuruId: sumber.guruId, jumlahSoal: sumber.soal.length },
      ctx: konteksDari(req),
    });
    return NextResponse.json({ id: baru.id });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
