import { notFound } from 'next/navigation';
import { JudulHalaman } from '@/components/StafShell';
import { PanelKesehatan } from '@/components/admin/PanelKesehatan';
import { wajibAdmin } from '@/lib/auth';
import { dataKesehatan } from '@/lib/kesehatan';

export const dynamic = 'force-dynamic';

/** Raka #14: kesehatan sistem (Admin Utama). */
export default async function HalamanKesehatan() {
  const { admin } = await wajibAdmin();
  if (admin.peran !== 'UTAMA') notFound();
  return (
    <>
      <JudulHalaman judul="Kesehatan sistem" sub="Diperbarui otomatis tiap 15 detik selama halaman ini terbuka." />
      <PanelKesehatan awal={await dataKesehatan()} />
    </>
  );
}
