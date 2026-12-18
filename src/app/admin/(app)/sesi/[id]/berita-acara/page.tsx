import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BeritaAcaraCetak } from '@/components/BeritaAcaraCetak';
import { aksesSesiAdmin } from '@/lib/adminApi';
import { GalatApi } from '@/lib/galatApi';
import { dataCetakBeritaAcara } from '@/lib/pengawas';

export const dynamic = 'force-dynamic';

export default async function CetakBeritaAcaraAdmin({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  try {
    await aksesSesiAdmin(id);
  } catch (e) {
    if (e instanceof GalatApi) notFound();
    throw e;
  }
  const d = await dataCetakBeritaAcara(id);
  if (!d) notFound();
  return (
    <>
      <Link href={`/admin/sesi/${id}`} className="cetak-sembunyi mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Kembali ke pantau
      </Link>
      <BeritaAcaraCetak d={d} />
    </>
  );
}
