import type { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { hitungTerkunciSampai, pelanggaranBerat, perpanjangKunci, waktuKejadian } from '@/lib/kunciLayar';
import { catatLog, konteksDari } from '@/lib/log';
import { jawabGalat, konteksUjian } from '@/lib/ujianSiswa';

/**
 * Kode yang tidak lagi dikirim perangkat siswa (Jo #4/#5): PrintScreen dan keluar layar penuh bukan pelanggaran,
 * dan peristiwa koneksi/wake lock tidak dicatat. Tetap diterima (antrean offline lama mungkin masih mengirimnya),
 * tetapi tidak dicatat dan tidak mengubah apa pun.
 */
const DIHENTIKAN = new Set(['PRINTSCREEN_TERDETEKSI', 'KELUAR_LAYAR_PENUH', 'WAKE_LOCK_TIDAK_TERSEDIA', 'KONEKSI_PUTUS', 'KONEKSI_TERSAMBUNG']);
const DIIZINKAN = new Set(['KELUAR_TAB', 'KEMBALI_TAB', 'SIRINE_DIBUNYIKAN', ...DIHENTIKAN]);

type KeadaanPeserta = { id: number; pelanggaran: number; sedangKeluarSejak: Date | null; terkunciSampai: Date | null };

/** Peristiwa anti-kecurangan dari perangkat siswa (AMAN-06..08, LOG-02). Pelanggaran mengunci layar (Jo #4). */
export async function POST(req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const { sesiId } = await params;
    const ctx = konteksDari(req);
    const k = await konteksUjian(Number(sesiId));
    const body = await req.json().catch(() => ({}));
    const kode = String(body.kode ?? '');
    // Body dari klien sudah berupa JSON hasil req.json(), jadi objeknya valid sebagai kolom Json.
    const data = (body.data && typeof body.data === 'object' ? body.data : {}) as Prisma.InputJsonObject;
    if (!DIIZINKAN.has(kode)) return NextResponse.json({ pesan: 'Peristiwa tidak dikenal' }, { status: 400 });

    const now = k.now;
    let p: KeadaanPeserta = k.peserta;
    const jawab = () =>
      NextResponse.json({
        ok: true,
        pelanggaran: p.pelanggaran,
        terkunciSampai: p.terkunciSampai?.toISOString() ?? null,
        serverNow: now.toISOString(),
      });
    if (!k.peserta.jamMasuk || k.peserta.jamKumpul || DIHENTIKAN.has(kode)) return jawab();
    // Jo #4: kunci dihitung dari jam kejadian di perangkat (jam server tersinkron), bukan jam tiba, agar peristiwa
    // yang tertahan saat offline tidak mengunci dua kali. Tidak boleh sebelum siswa masuk atau setelah sekarang.
    const t = new Date(waktuKejadian(body.t, k.peserta.jamMasuk.getTime(), now.getTime()));

    const aktor = { aktorTipe: 'SISWA' as const, aktorId: k.login.siswa.id, pesertaId: k.peserta.id, sesiId: k.sesi.id, ctx };
    const pilih = { id: true, pelanggaran: true, sedangKeluarSejak: true, terkunciSampai: true } as const;

    if (kode === 'KELUAR_TAB') {
      // Jo #4: pindah tab selama layar terkunci tidak dihitung dan tidak memperpanjang kunci.
      // Update bersyarat: dua peristiwa bersamaan hanya menghitung satu pelanggaran.
      const hasil = await prisma.$transaction(async (tx) => {
        const { count } = await tx.pesertaSesi.updateMany({
          where: { id: p.id, sedangKeluarSejak: null, OR: [{ terkunciSampai: null }, { terkunciSampai: { lte: t } }] },
          data: { pelanggaran: { increment: 1 }, sedangKeluarSejak: t, lastSeen: now },
        });
        if (count === 0) return null;
        const { pelanggaran } = await tx.pesertaSesi.findUniqueOrThrow({ where: { id: p.id }, select: { pelanggaran: true } });
        return tx.pesertaSesi.update({
          where: { id: p.id },
          data: {
            terkunciSampai: new Date(hitungTerkunciSampai(pelanggaran, t.getTime())),
            // Penanda di dashboard Pantau (Jo #7), terlepas dari sakelar suara sirine.
            ...(pelanggaranBerat(pelanggaran) ? { sirine: true } : {}),
          },
          select: pilih,
        });
      });
      if (hasil) {
        p = hasil;
        await catatLog({ ...aktor, kode, data: { urutan: p.pelanggaran, jenis: data.jenis } });
      } else {
        p = await prisma.pesertaSesi.findUniqueOrThrow({ where: { id: p.id }, select: pilih });
      }
    } else if (kode === 'KEMBALI_TAB') {
      const hasil = await prisma.$transaction(async (tx) => {
        const kini = await tx.pesertaSesi.findUniqueOrThrow({ where: { id: p.id }, select: pilih });
        if (!kini.sedangKeluarSejak) return { p: kini, dur: null };
        // Jam kembali tidak boleh sebelum jam keluar yang tercatat.
        const kembali = Math.max(t.getTime(), kini.sedangKeluarSejak.getTime());
        const dariServer = (kembali - kini.sedangKeluarSejak.getTime()) / 1000;
        const dariKlien = Number(data.durasiDetik);
        // Bila sempat offline, durasi dari perangkat lebih akurat; tetap dibatasi oleh hitungan server.
        const dur = Math.round(Number.isFinite(dariKlien) && dariKlien > 0 ? Math.min(dariKlien, dariServer) : dariServer);
        // Jo #4: kunci dihitung ulang sejak siswa kembali, sehingga keluar lama tidak menghindari hukuman.
        const terkunciSampai = new Date(perpanjangKunci(kini.terkunciSampai?.getTime() ?? null, kini.pelanggaran, kembali));
        const { count } = await tx.pesertaSesi.updateMany({
          where: { id: p.id, sedangKeluarSejak: { not: null } },
          data: { durasiKeluarDetik: { increment: dur }, sedangKeluarSejak: null, terkunciSampai, lastSeen: now },
        });
        if (count === 0) return { p: await tx.pesertaSesi.findUniqueOrThrow({ where: { id: p.id }, select: pilih }), dur: null };
        return { p: { ...kini, sedangKeluarSejak: null, terkunciSampai }, dur };
      });
      p = hasil.p;
      if (hasil.dur != null) await catatLog({ ...aktor, kode, data: { urutan: p.pelanggaran, durasiDetik: hasil.dur } });
    } else if (kode === 'SIRINE_DIBUNYIKAN') {
      // P3-11, Jo #5: log minimal, sirine tidak dicatat ke log. Penanda sirine tetap diisi untuk notifikasi Pantau.
      p = await prisma.pesertaSesi.update({ where: { id: p.id }, data: { sirine: true }, select: pilih });
    }
    return jawab();
  } catch (e) {
    return jawabGalat(e);
  }
}
