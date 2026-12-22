import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { aksesPaket } from '@/lib/guruApi';
import { idDariUrl } from '@/lib/idParam';
import { bacaFileSoal } from '@/lib/imporSoal';
import { perluNyalakanFoto } from '@/lib/aturanSoal';
import { catatLog, konteksDari } from '@/lib/log';
import { kunciBarisPaket } from '@/lib/paket';

type Ctx = { params: Promise<{ id: string }> };

const MAKS_UKURAN = 5 * 1024 * 1024;

/**
 * Impor soal dari Excel ke paket Draf. Form: `berkas` (.xlsx) dan, untuk menyimpan, `simpan=1`.
 * Tanpa `simpan`: hanya pratinjau pemeriksaan per baris. Dengan `simpan`: berkas dibaca ulang dan soal yang lolos
 * ditambahkan di akhir paket dalam satu transaksi; baris bermasalah dilewati.
 */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const id = idDariUrl((await params).id, 'Paket tidak ditemukan.');
    const { guru } = await aksesPaket(id, true);
    const form = await req.formData().catch(() => null);
    const berkas = form?.get('berkas');
    if (!(berkas instanceof File)) throw new GalatApi(400, 'Berkas tidak ditemukan.');
    if (berkas.size > MAKS_UKURAN) throw new GalatApi(400, 'Ukuran berkas maksimal 5 MB.');
    const hasil = await bacaFileSoal(await berkas.arrayBuffer());
    if ('galat' in hasil) throw new GalatApi(400, hasil.galat);
    const lolos = hasil.baris.flatMap((b) => (b.soal ? [b.soal] : []));

    if (form?.get('simpan') !== '1') {
      return NextResponse.json({
        valid: lolos.length,
        baris: hasil.baris.map((b) => ({ baris: b.baris, ...b.ringkas, masalah: b.masalah, valid: !!b.soal })),
      });
    }
    if (!lolos.length) throw new GalatApi(400, 'Tidak ada soal yang lolos pemeriksaan untuk disimpan.');
    await prisma.$transaction(async (tx) => {
      await kunciBarisPaket(tx, id); // P3-49: bergiliran dengan tambah/hapus soal pada paket yang sama
      const max = await tx.soal.aggregate({ where: { paketId: id }, _max: { nomor: true } });
      let nomor = max._max.nomor ?? 0;
      for (const s of lolos) {
        await tx.soal.create({
          data: {
            paketId: id,
            nomor: ++nomor,
            tipe: s.tipe,
            teks: s.teks,
            bobot: s.bobot,
            hitungan: s.hitungan,
            pedoman: s.pedoman,
            gambar: [],
            opsi: { create: s.opsi.map((o, urutan) => ({ ...o, urutan })) },
          },
        });
      }
      // Saran #3: impor soal hitungan menyalakan sakelar foto paket, hanya bila masih mati.
      if (perluNyalakanFoto(lolos)) await tx.paketSoal.updateMany({ where: { id, fotoHitungan: false }, data: { fotoHitungan: true } });
    });
    const dilewati = hasil.baris.length - lolos.length;
    await catatLog({ kode: 'SOAL_DIIMPOR', aktorTipe: 'GURU', aktorId: guru.id, data: { paketId: id, jumlah: lolos.length, dilewati, berkas: berkas.name }, ctx: konteksDari(req) });
    return NextResponse.json({ ok: true, jumlah: lolos.length, dilewati });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
