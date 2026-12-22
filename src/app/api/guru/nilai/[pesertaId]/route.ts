import { NextResponse } from 'next/server';
import { mengampuKelas } from '@/lib/aturanPenugasan';
import { PESAN_RINCIAN_DIHAPUS } from '@/lib/aturanPurge';
import { prisma } from '@/lib/db';
import { bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { aksesGuru } from '@/lib/guruApi';
import { idDariUrl } from '@/lib/idParam';
import { kunciNilaiKelas, kunciRincianSesi, PESAN_NILAI_TERKUNCI } from '@/lib/kunciNilai';
import { konteksDari, tulisLog } from '@/lib/log';
import { validasiNilaiAkhir } from '@/lib/penilaian';

/** NILAI-04..07: poin esai, Nilai Akhir bilangan bulat 0–100, setiap perubahan dicatat. */
export async function PUT(req: Request, { params }: { params: Promise<{ pesertaId: string }> }) {
  try {
    const { guru } = await aksesGuru();
    const id = idDariUrl((await params).pesertaId, 'Peserta tidak ditemukan.');
    const p = await prisma.pesertaSesi.findUnique({ where: { id }, include: { nilai: true, sesi: { include: { paket: { include: { soal: true } } } } } });
    if (!p || !mengampuKelas(guru.penugasan, p.kelasId, p.sesi.paket.mapelId)) {
      return NextResponse.json({ pesan: 'Tidak berhak menilai siswa ini.' }, { status: 403 });
    }
    if (!p.sesi.ditutupAt) return NextResponse.json({ pesan: 'Koreksi dibuka setelah sesi ditutup.' }, { status: 409 });
    if (p.sesi.rincianDihapusAt) return NextResponse.json({ pesan: PESAN_RINCIAN_DIHAPUS }, { status: 409 });
    if (await kunciNilaiKelas(p.sesi, p.kelasId)) return NextResponse.json({ pesan: PESAN_NILAI_TERKUNCI }, { status: 409 });
    const b = await bacaBodyJson(req);
    // Jangan menimpa perubahan dari tempat lain (mis. koreksi per nomor) sejak halaman ini dimuat.
    // versi = Nilai.updatedAt saat halaman dimuat, null bila nilai belum pernah disimpan.
    if (b.versi !== undefined && b.versi !== (p.nilai?.updatedAt.toISOString() ?? null)) {
      return NextResponse.json(
        { pesan: 'Nilai siswa ini sudah diubah di tempat lain (mis. koreksi per nomor) sejak halaman dibuka. Muat ulang halaman, periksa, lalu simpan lagi.' },
        { status: 409 },
      );
    }
    const v = validasiNilaiAkhir(b.nilaiAkhir);
    if (!v.ok) return NextResponse.json({ pesan: v.pesan }, { status: 400 });

    const esai = new Map(p.sesi.paket.soal.filter((s) => s.tipe === 'ESAI').map((s) => [String(s.id), s.bobot]));
    const poinEsai: Record<string, number> = {};
    for (const [k, val] of Object.entries((b.poinEsai ?? {}) as Record<string, unknown>)) {
      const maks = esai.get(k);
      const n = Number(val);
      if (maks == null || !Number.isFinite(n)) continue;
      if (n < 0 || n > maks) return NextResponse.json({ pesan: `Poin esai harus di antara 0 dan ${maks}.` }, { status: 400 });
      poinEsai[k] = n;
    }
    const lama = p.nilai?.nilaiAkhir ?? null;
    const tersimpan = await prisma.$transaction(async (tx) => {
      await kunciRincianSesi(tx, p.sesiId);
      const nilai = await tx.nilai.upsert({
        where: { pesertaId: id },
        create: { pesertaId: id, poinEsai, nilaiAkhir: v.nilai, catatan: b.catatan || null, diisiOleh: guru.nama },
        update: { poinEsai, nilaiAkhir: v.nilai, catatan: b.catatan || null, diisiOleh: guru.nama },
      });
      // Di transaksi yang sama: log yang ditulis sesudahnya bisa muncul lagi di sesi yang baru saja dipurge.
      await tulisLog(tx, {
        kode: 'NILAI_DIUBAH',
        aktorTipe: 'GURU',
        aktorId: guru.id,
        pesertaId: id,
        sesiId: p.sesiId,
        data: { guru: guru.nama, lama, baru: v.nilai, poinEsai },
        ctx: konteksDari(req),
      });
      return nilai;
    });
    return NextResponse.json({ ok: true, versi: tersimpan.updatedAt.toISOString() });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
