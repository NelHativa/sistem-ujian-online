import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BeritaAcaraCetak } from '@/components/BeritaAcaraCetak';
import { wajibGuru } from '@/lib/auth';
import { idSah } from '@/lib/idParam';
import { dataCetakBeritaAcara, sesiDiawasi } from '@/lib/pengawas';

export const dynamic = 'force-dynamic';

export default async function CetakBeritaAcaraGuru({ params }: { params: Promise<{ sesiId: string }> }) {
  const { guru } = await wajibGuru();
  const id = Number((await params).sesiId);
  if (!idSah(id) || !(await sesiDiawasi(id, guru.id))) notFound();
  const d = await dataCetakBeritaAcara(id);
  if (!d) notFound();
  return (
    <>
      <Link href={`/guru/mengawas/${id}`} className="cetak-sembunyi mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Kembali
      </Link>
      <BeritaAcaraCetak d={d} />
    </>
  );
}
