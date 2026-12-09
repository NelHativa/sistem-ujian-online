import { notFound } from 'next/navigation';
import { KartuPengawas } from '@/components/admin/KartuPengawas';
import { Pantau } from '@/components/admin/Pantau';
import { aksesSesiAdmin } from '@/lib/adminApi';
import { prisma } from '@/lib/db';
import { GalatApi } from '@/lib/guruApi';
import { daftarGuruPilihan } from '@/lib/pengawas';

export const dynamic = 'force-dynamic';

export default async function HalamanPantau({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  let r;
  try {
    r = await aksesSesiAdmin(id);
  } catch (e) {
    if (e instanceof GalatApi) notFound();
    throw e;
  }
  const s = r.sesi;
  const [pengawas, ba, guru] = await Promise.all([
    prisma.pengawasSesi.findMany({ where: { sesiId: id }, select: { guruId: true } }),
    prisma.beritaAcara.findUnique({ where: { sesiId: id }, select: { status: true } }),
    daftarGuruPilihan(),
  ]);
  return (
    <Pantau
      sesiId={id}
      info={{
        mapel: s.paket.mapel.nama,
        jenisUjian: s.paket.jenisUjian,
        guru: s.paket.guru.nama,
        tipe: s.tipe,
        kelas: s.kelas.map((k) => ({ id: k.kelas.id, nama: k.kelas.nama })),
        batasTerlambat: s.batasTerlambatMenit,
      }}
      tambahan={
        <KartuPengawas
          sesiId={id}
          guru={guru}
          pengawasIds={pengawas.map((p) => p.guruId)}
          statusBeritaAcara={ba?.status === 'FINAL' ? 'FINAL' : ba ? 'DRAF' : 'BELUM'}
        />
      }
    />
  );
}
