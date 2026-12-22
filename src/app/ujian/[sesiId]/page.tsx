import { notFound } from 'next/navigation';
import { AlurUjian } from '@/components/ujian/AlurUjian';
import { wajibSiswa } from '@/lib/auth';
import { idSah } from '@/lib/idParam';

export const dynamic = 'force-dynamic';

export default async function HalamanUjian({ params }: { params: Promise<{ sesiId: string }> }) {
  await wajibSiswa();
  const { sesiId } = await params;
  const id = Number(sesiId);
  // P3-15: id tidak sah (NaN, pecahan, ≤0, di luar int4) langsung 404, sama dengan API siswa.
  if (!idSah(id)) notFound();
  return <AlurUjian sesiId={id} />;
}
