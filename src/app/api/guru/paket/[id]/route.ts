import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { GalatApi, bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { aksesPaket, normalSoal } from '@/lib/guruApi';
import { idDariUrl } from '@/lib/idParam';
import { catatLog, konteksDari } from '@/lib/log';
import { kunciBarisPaket, paketTerkunci, validasiPaket } from '@/lib/paket';

type Ctx = { params: Promise<{ id: string }> };

/** Tambah soal. */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const id = idDariUrl((await params).id, 'Paket tidak ditemukan.');
    await aksesPaket(id, true);
    const s = normalSoal(await bacaBodyJson(req));
    // P3-49: nomor maks + 1 dibaca dan dipakai dalam satu transaksi dengan baris paket terkunci,
    // supaya dua tab atau impor yang berjalan bersamaan tidak memberi nomor yang sama.
    const soal = await prisma.$transaction(async (tx) => {
      await kunciBarisPaket(tx, id);
      const max = await tx.soal.aggregate({ where: { paketId: id }, _max: { nomor: true } });
      return tx.soal.create({
        data: {
          paketId: id,
          nomor: (max._max.nomor ?? 0) + 1,
          tipe: s.tipe,
          teks: s.teks,
          bobot: s.bobot,
          hitungan: s.hitungan,
          pedoman: s.pedoman,
          gambar: s.gambar,
          opsi: { create: s.opsi.map((o, urutan) => ({ ...o, urutan })) },
        },
      });
    });
    return NextResponse.json({ id: soal.id });
  } catch (e) {
    return jawabGalatApi(e);
  }
}

/** Finalkan / batalkan Final (SOAL-08, SOAL-09), dan sakelar paket: acak urutan soal per jenis, skor sebagian PGK. */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = idDariUrl((await params).id, 'Paket tidak ditemukan.');
    const { guru, paket } = await aksesPaket(id, false);
    const { aksi, aktif } = await bacaBodyJson(req);
    const ctx = konteksDari(req);
    if (aksi === 'ACAK_SOAL' || aksi === 'PGK_PARSIAL') {
      // Pengaturan paket hanya saat Draf, sama seperti mengubah soal. Draf tidak bisa dibuka lagi setelah sesi dimulai (paketTerkunci),
      // jadi urutan soal dan aturan skor yang berlaku untuk siswa tidak pernah berubah setelah ujian dimulai.
      if (typeof aktif !== 'boolean') throw new GalatApi(400, 'Nilai aktif harus true atau false.');
      if (paket.status === 'FINAL') throw new GalatApi(409, 'Paket berstatus Final. Batalkan status Final terlebih dahulu untuk mengubah pengaturan paket.');
      const acak = aksi === 'ACAK_SOAL';
      await prisma.paketSoal.update({ where: { id }, data: acak ? { acakSoal: aktif } : { pgkParsial: aktif } });
      await catatLog({ kode: acak ? 'PAKET_ACAK_SOAL' : 'PAKET_PGK_PARSIAL', aktorTipe: 'GURU', aktorId: guru.id, data: { paketId: id, aktif }, ctx });
      return NextResponse.json({ ok: true });
    }
    if (aksi === 'FINAL') {
      const soal = await prisma.soal.findMany({ where: { paketId: id }, include: { opsi: true }, orderBy: { nomor: 'asc' } });
      const v = validasiPaket(soal);
      if (v.masalah.length) return NextResponse.json({ pesan: 'Paket belum lengkap.', masalah: v.masalah }, { status: 400 });
      await prisma.paketSoal.update({ where: { id }, data: { status: 'FINAL', finalAt: new Date() } });
      await catatLog({ kode: 'PAKET_FINAL', aktorTipe: 'GURU', aktorId: guru.id, data: { paketId: id }, ctx });
      return NextResponse.json({ ok: true });
    }
    if (aksi === 'DRAF') {
      if (await paketTerkunci(id)) throw new GalatApi(409, 'Paket sudah terkunci karena sesi yang memakainya telah dimulai.');
      await prisma.paketSoal.update({ where: { id }, data: { status: 'DRAF', finalAt: null } });
      await catatLog({ kode: 'PAKET_DRAF', aktorTipe: 'GURU', aktorId: guru.id, data: { paketId: id }, ctx });
      return NextResponse.json({ ok: true });
    }
    throw new GalatApi(400, 'Aksi tidak dikenal.');
  } catch (e) {
    return jawabGalatApi(e);
  }
}
