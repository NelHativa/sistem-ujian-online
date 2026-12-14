import { NextResponse } from 'next/server';
import { alasanTolakKunci, validasiAlasanBuka } from '@/lib/aturanNilai';
import { mengampuKelas } from '@/lib/aturanPenugasan';
import { prisma } from '@/lib/db';
import { aksesGuru, jawabGalatApi } from '@/lib/guruApi';
import { idInduk } from '@/lib/kunciNilai';
import { catatLog, konteksDari } from '@/lib/log';
import { pesertaKelas } from '@/lib/rekap';

const jawab = (pesan: string, status: number) => NextResponse.json({ pesan }, { status });

/**
 * Kunci atau buka kunci nilai satu kelas pada satu sesi (beserta susulannya). Body: { sesiId, kelasId, aksi: 'KUNCI' | 'BUKA', alasan? }.
 * Hanya guru pengampu. Mengunci butuh Nilai Akhir lengkap; membuka wajib beralasan. Keduanya tercatat di log.
 */
export async function POST(req: Request) {
  try {
    const { guru } = await aksesGuru();
    const b = await req.json().catch(() => ({}));
    const kelasId = Number(b.kelasId);
    const sesi = await prisma.sesiUjian.findUnique({ where: { id: Number(b.sesiId) }, include: { paket: true } });
    if (!sesi || !mengampuKelas(guru.penugasan, kelasId, sesi.paket.mapelId)) return jawab('Tidak berhak mengelola nilai kelas ini.', 403);
    const indukId = idInduk(sesi);
    const kunciDi = { sesiId_kelasId: { sesiId: indukId, kelasId } };
    const sk = await prisma.sesiKelas.findUnique({ where: kunciDi, include: { sesi: true, kelas: true } });
    if (!sk) return jawab('Kelas ini bukan peserta sesi tersebut.', 404);
    if (!sk.sesi.ditutupAt) return jawab('Koreksi dibuka setelah sesi ditutup.', 409);
    const ctx = konteksDari(req);

    if (b.aksi === 'KUNCI') {
      if (sk.nilaiDikunciAt) return jawab('Nilai kelas ini sudah dikunci.', 409);
      const r = await pesertaKelas(indukId, kelasId);
      const susulanTerbuka = r.semuaSesi.filter((s) => s.tipe === 'SUSULAN' && !s.ditutupAt).length;
      const alasan = alasanTolakKunci(
        r.baris.map((x) => ({ nama: x.siswa.nama, jamMasuk: x.jamMasuk, nilaiAkhir: x.nilaiAkhir })),
        susulanTerbuka,
      );
      if (alasan) return jawab(alasan, 409);
      await prisma.sesiKelas.update({ where: kunciDi, data: { nilaiDikunciAt: new Date(), nilaiDikunciOleh: guru.nama } });
      await catatLog({
        kode: 'NILAI_DIKUNCI',
        aktorTipe: 'GURU',
        aktorId: guru.id,
        sesiId: indukId,
        data: { guru: guru.nama, kelasId, kelas: sk.kelas.nama, jumlahSiswa: r.baris.filter((x) => x.jamMasuk).length },
        ctx,
      });
      return NextResponse.json({ ok: true });
    }

    if (b.aksi === 'BUKA') {
      if (!sk.nilaiDikunciAt) return jawab('Nilai kelas ini belum dikunci.', 409);
      const galat = validasiAlasanBuka(b.alasan);
      if (galat) return jawab(galat, 400);
      await prisma.sesiKelas.update({ where: kunciDi, data: { nilaiDikunciAt: null, nilaiDikunciOleh: null } });
      await catatLog({
        kode: 'KUNCI_NILAI_DIBUKA',
        aktorTipe: 'GURU',
        aktorId: guru.id,
        sesiId: indukId,
        data: { guru: guru.nama, kelasId, kelas: sk.kelas.nama, alasan: String(b.alasan).trim(), dikunciSejak: sk.nilaiDikunciAt.toISOString(), dikunciOleh: sk.nilaiDikunciOleh },
        ctx,
      });
      return NextResponse.json({ ok: true });
    }

    return jawab('Aksi tidak dikenal.', 400);
  } catch (e) {
    return jawabGalatApi(e);
  }
}
