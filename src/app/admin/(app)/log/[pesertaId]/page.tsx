import { ArrowLeft, Paperclip } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DaftarLampiran } from '@/components/LampiranHitungan';
import { LogTimeline } from '@/components/LogTimeline';
import { wajibAdmin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { idSah } from '@/lib/idParam';
import { lampiranPeserta } from '@/lib/lampiranHitungan';

export default async function LogAdmin({ params }: { params: Promise<{ pesertaId: string }> }) {
  const { grupIds } = await wajibAdmin();
  const id = Number((await params).pesertaId);
  const p = idSah(id) ? await prisma.pesertaSesi.findUnique({ where: { id }, include: { kelas: true } }) : null;
  if (!p || !grupIds.includes(p.kelas.grupId)) notFound();
  const lampiran = (await lampiranPeserta([id])).get(id) ?? [];
  return (
    <>
      <Link href={`/admin/sesi/${p.sesiId}`} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Kembali ke pemantauan
      </Link>
      <h1 className="mb-4 text-2xl font-bold">Log aktivitas siswa</h1>
      {lampiran.length > 0 && (
        <div className="kartu mb-4 p-4">
          <h2 className="mb-2 flex items-center gap-1.5 font-semibold">
            <Paperclip className="h-4 w-4" /> Foto lembar hitungan ({lampiran.length})
          </h2>
          <DaftarLampiran lampiran={lampiran} />
        </div>
      )}
      <LogTimeline pesertaId={id} />
    </>
  );
}
