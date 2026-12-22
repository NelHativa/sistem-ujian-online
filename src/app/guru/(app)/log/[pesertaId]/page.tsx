import { ArrowLeft, Paperclip } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DaftarLampiran } from '@/components/LampiranHitungan';
import { LogTimeline } from '@/components/LogTimeline';
import { mengampuKelas } from '@/lib/aturanPenugasan';
import { wajibGuru } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { idSah } from '@/lib/idParam';
import { lampiranPeserta } from '@/lib/lampiranHitungan';

export default async function LogGuru({ params }: { params: Promise<{ pesertaId: string }> }) {
  const { guru } = await wajibGuru();
  const id = Number((await params).pesertaId);
  if (!idSah(id)) notFound();
  const p = await prisma.pesertaSesi.findUnique({ where: { id }, include: { sesi: { include: { paket: true } } } });
  // Guru hanya melihat log siswa yang diajarnya (LOG-05).
  if (!p || !mengampuKelas(guru.penugasan, p.kelasId, p.sesi.paket.mapelId)) notFound();
  const lampiran = (await lampiranPeserta([id])).get(id) ?? [];
  return (
    <>
      <Link href={`/guru/koreksi/${p.sesiId}?kelas=${p.kelasId}`} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Kembali ke daftar peserta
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
