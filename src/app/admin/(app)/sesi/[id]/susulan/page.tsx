import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JudulHalaman } from '@/components/StafShell';
import { FormSusulan } from '@/components/admin/FormSusulan';
import { PitaRincianDihapus } from '@/components/guru/RincianDihapus';
import { aksesSesiInduk } from '@/lib/adminApi';
import { isoTanggalWIB, tanggalJam } from '@/lib/format';
import { GalatApi } from '@/lib/galatApi';
import { idSah } from '@/lib/idParam';
import { daftarGuruPilihan } from '@/lib/pengawas';
import { getPengaturan } from '@/lib/settings';
import { calonSusulan } from '@/lib/susulan';

export default async function Susulan({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!idSah(id)) notFound();
  let r;
  try {
    // Dari sesi susulan pun, yang dipakai sebagai induk adalah sesi Reguler-nya.
    r = await aksesSesiInduk(id);
  } catch (e) {
    if (e instanceof GalatApi) notFound();
    throw e;
  }
  const s = r.sesi;
  const [siswa, pengaturan] = await Promise.all([calonSusulan(s, r.grupIds), getPengaturan()]);
  return (
    <>
      <Link href={`/admin/sesi/${id}`} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Kembali
      </Link>
      <JudulHalaman
        judul="Buat sesi susulan"
        sub={`${s.paket.mapel.nama} (${s.paket.jenisUjian}) · sesi reguler ${tanggalJam(s.mulai)} · memakai paket soal yang sama dengan token baru`}
      />
      {s.rincianDihapusAt ? (
        <PitaRincianDihapus />
      ) : (
        <FormSusulan
          sesiIndukId={s.id}
          guru={await daftarGuruPilihan()}
          tanggalAwal={isoTanggalWIB(new Date())}
          batasDefault={pengaturan.batasTerlambatDefault}
          siswa={siswa.map((x) => ({ id: x.id, nama: x.nama, kelas: x.kelas, noUrut: x.noUrut }))}
        />
      )}
    </>
  );
}
