import { ArrowLeft, CheckSquare, Info, Square } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LembarSoalCetak } from '@/components/guru/LembarSoalCetak';
import { TombolCetak } from '@/components/TombolCetak';
import { wajibGuru } from '@/lib/auth';
import { alasanTolakCetakSoal } from '@/lib/cetakSoal';
import { prisma } from '@/lib/db';
import { idSah } from '@/lib/idParam';
import { daftarTeks } from '@/lib/kolomJson';
import { paketMilikGuru } from '@/lib/paket';
import { daftarPeriode, periodeSesi } from '@/lib/periode';
import { getPengaturan } from '@/lib/settings';

export const dynamic = 'force-dynamic';

const CSS_CETAK = '@media print { @page { size: A4; margin: 15mm; } }';

/** Ekspor soal ke PDF lewat dialog cetak browser (Saran #2). Hanya pemilik paket, dan hanya setelah semua sesi ujiannya selesai. */
export default async function CetakSoal({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ kunci?: string }> }) {
  const { guru } = await wajibGuru();
  const id = Number((await params).id);
  if (!idSah(id) || !(await paketMilikGuru(id, guru.id))) notFound();
  const [paket, pengaturan, daftar] = await Promise.all([
    prisma.paketSoal.findUniqueOrThrow({
      where: { id },
      include: {
        mapel: true,
        soal: { include: { opsi: { orderBy: { urutan: 'asc' } } }, orderBy: { nomor: 'asc' } },
        sesi: { select: { ditutupAt: true, mulai: true }, orderBy: { mulai: 'desc' } },
      },
    }),
    getPengaturan(),
    daftarPeriode(),
  ]);
  const denganKunci = (await searchParams).kunci === '1';
  // Aturan ditegakkan di sini, bukan hanya lewat tombol di editor.
  const alasan = alasanTolakCetakSoal(paket);
  const kembali = (
    <Link href={`/guru/paket/${id}`} className="cetak-sembunyi mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
      <ArrowLeft className="h-4 w-4" /> Kembali ke paket
    </Link>
  );

  if (alasan) {
    return (
      <>
        {kembali}
        <div className="kartu mx-auto max-w-xl p-6">
          <h1 className="text-lg font-bold">PDF soal belum tersedia</h1>
          <p className="mt-2 text-sm text-slate-600">{alasan}</p>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{CSS_CETAK}</style>
      {kembali}
      <div className="cetak-sembunyi kartu mx-auto mb-4 max-w-3xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <TombolCetak />
          <Link href={`/guru/paket/${id}/cetak${denganKunci ? '' : '?kunci=1'}`} className="btn-garis" replace>
            {denganKunci ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />} Sertakan kunci jawaban & pedoman esai
          </Link>
        </div>
        <ul className="mt-3 space-y-1 text-xs text-slate-600">
          <li className="flex gap-1.5">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" /> Di dialog cetak, pilih tujuan “Simpan sebagai PDF”.
          </li>
          <li className="flex gap-1.5">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" /> Urutan soal dan opsi mengikuti paket asli, bukan urutan acak di layar siswa.
          </li>
          <li className="flex gap-1.5">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" /> Sebelum membagikan PDF ke siswa, pastikan tidak ada lagi ujian susulan yang memakai paket ini.
          </li>
        </ul>
      </div>
      <LembarSoalCetak
        // Periode sesi terakhir yang memakai paket ini (P3-04); pasti ada, karena paket tanpa sesi sudah ditolak di atas.
        kop={{ namaSekolah: pengaturan.namaSekolah, periode: periodeSesi(paket.sesi[0], daftar) }}
        paket={{ judul: paket.judul, mapel: paket.mapel.nama, tingkat: paket.tingkat, jenisUjian: paket.jenisUjian }}
        soal={paket.soal.map((s) => ({
          id: s.id,
          nomor: s.nomor,
          tipe: s.tipe,
          teks: s.teks,
          gambar: daftarTeks(s.gambar),
          pedoman: s.pedoman,
          opsi: s.opsi.map((o) => ({ teks: o.teks, benar: o.benar })),
        }))}
        denganKunci={denganKunci}
      />
    </>
  );
}
