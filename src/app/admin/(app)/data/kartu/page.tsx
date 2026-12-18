import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TombolCetak } from '@/components/TombolCetak';
import { LABEL_SEMESTER } from '@/lib/aturanPeriode';
import { wajibAdmin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { periodeSekarang } from '@/lib/periode';
import { getPengaturan } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/** Kartu peserta siap cetak A4: dua kolom, dan kartu tidak terpotong antarhalaman. */
const CSS_CETAK = '@media print { @page { size: A4; margin: 12mm; } }';

export default async function KartuPeserta({ searchParams }: { searchParams: Promise<{ kelas?: string }> }) {
  const { grupIds } = await wajibAdmin();
  const teks = (await searchParams).kelas ?? '';
  const kelas = /^\d{1,9}$/.test(teks) ? await prisma.kelas.findUnique({ where: { id: Number(teks) } }) : null;
  // Kelas di luar grup admin disamakan dengan kelas yang tidak ada, supaya tidak ada informasi yang bocor.
  if (!kelas || !grupIds.includes(kelas.grupId)) notFound();

  const [siswa, t, periode] = await Promise.all([
    prisma.siswa.findMany({ where: { kelasId: kelas.id, status: 'AKTIF' }, orderBy: { noUrut: 'asc' } }),
    getPengaturan(),
    periodeSekarang(),
  ]);

  return (
    <>
      <style>{CSS_CETAK}</style>
      <div className="cetak-sembunyi mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link href={`/admin/data?tab=siswa&kelas=${kelas.id}`} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
          <ArrowLeft className="h-4 w-4" /> Kembali ke data master
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-600">
            Kelas {kelas.nama}, {siswa.length} siswa aktif
          </span>
          <TombolCetak />
        </div>
      </div>

      {siswa.length === 0 ? (
        <p className="cetak-sembunyi text-center text-slate-500">Belum ada siswa aktif di kelas ini.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {siswa.map((s) => (
            <article key={s.id} className="break-inside-avoid rounded-lg border-2 border-slate-800 p-4 text-slate-900">
              <header className="border-b border-slate-300 pb-2">
                <div className="font-heading text-sm font-bold">{t.namaSekolah}</div>
                <div className="text-xs">
                  Tahun ajaran {periode.tahunAjaran} / {LABEL_SEMESTER[periode.semester]}
                </div>
              </header>
              <h2 className="mt-2 text-center text-base font-bold uppercase tracking-wide">Kartu Peserta Ujian</h2>
              <table className="mt-2 w-full text-sm">
                <tbody>
                  <tr>
                    <td className="w-24 py-0.5 align-top">Nama</td>
                    <td className="w-3 py-0.5 align-top">:</td>
                    <td className="py-0.5 font-semibold">{s.nama}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">Kelas</td>
                    <td className="py-0.5 align-top">:</td>
                    <td className="py-0.5">{kelas.nama}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">No. Urut</td>
                    <td className="py-0.5 align-top">:</td>
                    <td className="py-0.5">{s.noUrut}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">ID login</td>
                    <td className="py-0.5 align-top">:</td>
                    <td className="py-0.5 font-mono font-semibold">{s.nisn ?? s.nis}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">Password awal</td>
                    <td className="py-0.5 align-top">:</td>
                    <td className="py-0.5 font-mono font-semibold">{s.tglLahir}</td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-2 text-[11px] leading-snug text-slate-600">Password awal. Bila sudah diganti, gunakan password baru.</p>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
