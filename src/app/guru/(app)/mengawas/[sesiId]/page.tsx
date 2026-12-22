import { notFound } from 'next/navigation';
import { Pantau } from '@/components/admin/Pantau';
import { FormBeritaAcara } from '@/components/guru/FormBeritaAcara';
import { wajibGuru } from '@/lib/auth';
import { idSah } from '@/lib/idParam';
import { sesiDiawasi } from '@/lib/pengawas';

export const dynamic = 'force-dynamic';

/** Layar pengawas: pantau peserta (tanpa aksi admin) dan isian berita acara. Tidak memuat soal. */
export default async function HalamanMengawas({ params }: { params: Promise<{ sesiId: string }> }) {
  const { guru } = await wajibGuru();
  const id = Number((await params).sesiId);
  if (!idSah(id)) notFound();
  const s = await sesiDiawasi(id, guru.id);
  if (!s) notFound();
  return (
    <>
      <Pantau
        sesiId={id}
        mode="PENGAWAS"
        info={{
          mapel: s.paket.mapel.nama,
          jenisUjian: s.paket.jenisUjian,
          guru: s.paket.guru.nama,
          tipe: s.tipe,
          kelas: s.kelas.map((k) => ({ id: k.kelas.id, nama: k.kelas.nama })),
          batasTerlambat: s.batasTerlambatMenit,
          ruang: s.ruang,
        }}
      />
      <FormBeritaAcara sesiId={id} />
    </>
  );
}
