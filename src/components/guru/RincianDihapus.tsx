import { Archive, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { PESAN_RINCIAN_DIHAPUS } from '@/lib/aturanPurge';

/** Pita keterangan untuk sesi yang rinciannya sudah dipurge. */
export function PitaRincianDihapus() {
  return (
    <div className="mb-4 flex gap-2 rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
      <Archive className="mt-0.5 h-4 w-4 shrink-0" /> {PESAN_RINCIAN_DIHAPUS}
    </div>
  );
}

/** Pengganti isi halaman koreksi per siswa, per nomor, dan analisis bila rincian sesinya sudah dipurge. */
export function RincianDihapus({ href, kelas, keterangan }: { href: string; kelas: string; keterangan: string }) {
  return (
    <>
      <Link href={href} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Daftar peserta {kelas}
      </Link>
      <h1 className="mb-4 text-2xl font-bold">{keterangan}</h1>
      <PitaRincianDihapus />
    </>
  );
}
