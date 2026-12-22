import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { GalatApi } from '@/lib/galatApi';
import { rincianSesiDihapus } from '@/lib/kunciNilai';
import { hapusLampiran, simpanLampiran } from '@/lib/penyimpanan';
import {
  MAKS_BYTE_LAMPIRAN,
  MAKS_FILE_LAMPIRAN,
  PESAN_UNGGAH_DITUTUP,
  batasUnggahFoto,
  deteksiJenisLampiran,
  durasiUnggahEfektif,
  rapikanNamaAsli,
  statusUnggah,
} from '@/lib/unggahFoto';
import { adaSoalHitungan, jawabGalat, konteksUjian } from '@/lib/ujianSiswa';

export const dynamic = 'force-dynamic';

/** Jo #2: keadaan jendela unggah lembar hitungan untuk peserta yang sedang login. */
async function keadaanUnggah(sesiId: number) {
  const k = await konteksUjian(sesiId);
  const perlu = await adaSoalHitungan(k.sesi.paketId);
  const { menit } = durasiUnggahEfektif(k.sesi.durasiUnggahMenit, k.t.durasiUnggahFotoMenit);
  // Rincian yang sudah dipurge (Raka #9) tidak boleh terisi lagi, walau jendelanya diperpanjang.
  const status = k.sesi.rincianDihapusAt ? 'DITUTUP' : statusUnggah({ jamKumpul: k.peserta.jamKumpul, selesai: k.sesi.selesai, menit, now: k.now });
  return { k, perlu, menit, status, batas: batasUnggahFoto(k.sesi.selesai, menit) };
}

/** Daftar lampiran milik peserta + aturan unggahnya. `perlu: false` bila paket tidak punya soal hitungan. */
export async function GET(_req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const sesiId = Number((await params).sesiId);
    const { k, perlu, menit, status, batas } = await keadaanUnggah(sesiId);
    if (!perlu) return NextResponse.json({ perlu: false, serverNow: k.now.toISOString() });
    const lampiran = await prisma.lampiranHitungan.findMany({ where: { pesertaId: k.peserta.id }, orderBy: { id: 'asc' } });
    return NextResponse.json({
      perlu: true,
      status,
      bolehUnggah: status === 'TERBUKA',
      batas: batas.toISOString(),
      menit,
      maksFile: MAKS_FILE_LAMPIRAN,
      maksByte: MAKS_BYTE_LAMPIRAN,
      lampiran: lampiran.map((l) => ({ id: l.id, namaAsli: l.namaAsli, mime: l.mime, ukuran: l.ukuran, createdAt: l.createdAt.toISOString() })),
      serverNow: k.now.toISOString(),
    });
  } catch (e) {
    return jawabGalat(e);
  }
}

/**
 * Unggah satu file lembar hitungan (field `file`). Jendela, signature, ukuran, dan jumlah diperiksa di server (Jo #2).
 * Unggahan siswa sengaja tidak dicatat di log aktivitas (log siswa minimal).
 */
export async function POST(req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const sesiId = Number((await params).sesiId);
    const { k, perlu, status } = await keadaanUnggah(sesiId);
    if (!perlu) throw new GalatApi(409, 'Ujian ini tidak memerlukan lembar hitungan.');
    if (status === 'BELUM_SELESAI') throw new GalatApi(409, 'Kumpulkan ujian terlebih dahulu, lalu unggah lembar hitungan.', 'BELUM_SELESAI');
    if (status === 'DITUTUP') throw new GalatApi(409, PESAN_UNGGAH_DITUTUP, 'UNGGAH_DITUTUP');

    // Tolak lebih awal sebelum membaca badan permintaan yang jelas terlalu besar (ruang 64 KB untuk pembungkus multipart).
    const panjang = Number(req.headers.get('content-length') ?? 0);
    if (panjang > MAKS_BYTE_LAMPIRAN + 64 * 1024) throw new GalatApi(413, 'Ukuran file maksimal 10 MB.');

    const jumlah = await prisma.lampiranHitungan.count({ where: { pesertaId: k.peserta.id } });
    if (jumlah >= MAKS_FILE_LAMPIRAN) throw new GalatApi(409, `Maksimal ${MAKS_FILE_LAMPIRAN} file. Hapus salah satu file untuk menggantinya.`);

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new GalatApi(400, 'Permintaan unggah tidak valid.');
    }
    const file = form.get('file');
    if (!(file instanceof File)) throw new GalatApi(400, 'File tidak ditemukan.');
    if (file.size === 0) throw new GalatApi(400, 'File kosong.');
    if (file.size > MAKS_BYTE_LAMPIRAN) throw new GalatApi(413, 'Ukuran file maksimal 10 MB.');
    const isi = new Uint8Array(await file.arrayBuffer());
    const jenis = deteksiJenisLampiran(isi);
    if (!jenis) throw new GalatApi(400, 'Format file harus PNG, JPG, HEIC, atau PDF.');

    const namaFile = await simpanLampiran(k.sesi.id, isi, jenis.ekstensi);
    let baru;
    try {
      baru = await prisma.$transaction(async (tx) => {
        if (await rincianSesiDihapus(tx, k.sesi.id)) throw new GalatApi(409, PESAN_UNGGAH_DITUTUP, 'UNGGAH_DITUTUP');
        return tx.lampiranHitungan.create({
          data: { pesertaId: k.peserta.id, namaFile, namaAsli: rapikanNamaAsli(file.name), mime: jenis.mime, ukuran: isi.length },
        });
      });
    } catch (e) {
      await hapusLampiran(k.sesi.id, namaFile);
      throw e;
    }
    // Dua unggahan bersamaan bisa sama-sama lolos hitungan di atas; yang melebihi batas dibatalkan.
    const urutan = await prisma.lampiranHitungan.count({ where: { pesertaId: k.peserta.id, id: { lte: baru.id } } });
    if (urutan > MAKS_FILE_LAMPIRAN) {
      await prisma.lampiranHitungan.delete({ where: { id: baru.id } });
      await hapusLampiran(k.sesi.id, namaFile);
      throw new GalatApi(409, `Maksimal ${MAKS_FILE_LAMPIRAN} file. Hapus salah satu file untuk menggantinya.`);
    }
    return NextResponse.json({
      ok: true,
      lampiran: { id: baru.id, namaAsli: baru.namaAsli, mime: baru.mime, ukuran: baru.ukuran, createdAt: baru.createdAt.toISOString() },
      serverNow: new Date().toISOString(),
    });
  } catch (e) {
    return jawabGalat(e);
  }
}
