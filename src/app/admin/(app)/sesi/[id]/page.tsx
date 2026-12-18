import { Pencil } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { HapusSesi } from '@/components/admin/HapusSesi';
import { KartuPengawas } from '@/components/admin/KartuPengawas';
import { Pantau } from '@/components/admin/Pantau';
import { PitaRincianDihapus } from '@/components/guru/RincianDihapus';
import { aksesSesiAdmin } from '@/lib/adminApi';
import { prisma } from '@/lib/db';
import { GalatApi } from '@/lib/galatApi';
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
  const [pengawas, ba, guru, adaMasuk, adaSusulan] = await Promise.all([
    prisma.pengawasSesi.findMany({ where: { sesiId: id }, select: { guruId: true } }),
    prisma.beritaAcara.findUnique({ where: { sesiId: id }, select: { status: true } }),
    daftarGuruPilihan(),
    prisma.pesertaSesi.count({ where: { sesiId: id, OR: [{ jamMasuk: { not: null } }, { masukRuangTungguAt: { not: null } }] } }),
    prisma.sesiUjian.count({ where: { sesiIndukId: id } }),
  ]);
  // Raka #11: hapus hanya selama belum ada siswa yang masuk, tanpa susulan, dan berita acara belum final (diperiksa ulang di server).
  const bolehHapus = !adaMasuk && !adaSusulan && ba?.status !== 'FINAL';
  const judul = `${s.paket.mapel.nama} · ${s.kelas.map((k) => k.kelas.nama).join(', ')}`;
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
        ruang: s.ruang,
      }}
      tambahan={
        <>
          {s.rincianDihapusAt && <PitaRincianDihapus />}
          {(!s.ditutupAt || bolehHapus) && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {!s.ditutupAt && (
                <Link href={`/admin/sesi/${id}/ubah`} className="btn-garis btn-kecil">
                  <Pencil className="h-3.5 w-3.5" /> Ubah sesi
                </Link>
              )}
              {bolehHapus && <HapusSesi sesiId={id} judul={judul} keJadwal kecil />}
            </div>
          )}
          <KartuPengawas
            sesiId={id}
            guru={guru}
            pengawasIds={pengawas.map((p) => p.guruId)}
            statusBeritaAcara={ba?.status === 'FINAL' ? 'FINAL' : ba ? 'DRAF' : 'BELUM'}
          />
        </>
      }
    />
  );
}
