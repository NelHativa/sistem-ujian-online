import { notFound } from 'next/navigation';
import { EditorPaket } from '@/components/guru/EditorPaket';
import { wajibGuru } from '@/lib/auth';
import { alasanTolakCetakSoal } from '@/lib/cetakSoal';
import { prisma } from '@/lib/db';
import { idSah } from '@/lib/idParam';
import { daftarTeks } from '@/lib/kolomJson';
import { paketMilikGuru, paketTerkunci, validasiPaket } from '@/lib/paket';

export default async function HalamanPaket({ params }: { params: Promise<{ id: string }> }) {
  const { guru } = await wajibGuru();
  const id = Number((await params).id);
  if (!idSah(id) || !(await paketMilikGuru(id, guru.id))) notFound();
  const paket = await prisma.paketSoal.findUniqueOrThrow({
    where: { id },
    include: { mapel: true, soal: { include: { opsi: { orderBy: { urutan: 'asc' } } }, orderBy: { nomor: 'asc' } }, sesi: true },
  });
  const v = validasiPaket(paket.soal);
  return (
    <EditorPaket
      paket={{
        id: paket.id,
        judul: paket.judul,
        mapel: paket.mapel.nama,
        tingkat: paket.tingkat,
        jenisUjian: paket.jenisUjian,
        status: paket.status,
        acakSoal: paket.acakSoal,
        pgkParsial: paket.pgkParsial,
        fotoHitungan: paket.fotoHitungan,
        terkunci: await paketTerkunci(id),
        jumlahSesi: paket.sesi.length,
        alasanTolakPdf: alasanTolakCetakSoal(paket),
      }}
      soal={paket.soal.map((s) => ({
        id: s.id,
        nomor: s.nomor,
        tipe: s.tipe,
        teks: s.teks,
        bobot: s.bobot,
        hitungan: s.hitungan,
        pedoman: s.pedoman,
        gambar: daftarTeks(s.gambar),
        opsi: s.opsi.map((o) => ({ id: o.id, teks: o.teks, benar: o.benar })),
      }))}
      validasi={v}
    />
  );
}
