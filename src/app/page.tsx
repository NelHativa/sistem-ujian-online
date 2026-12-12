import { redirect } from 'next/navigation';
import { PilihPeran } from '@/components/PilihPeran';
import { siswaLogin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Halaman utama: pilih login sebagai Murid atau Guru (Saran #1). Login siswa ada di `/siswa`, guru di `/guru`. */
export default async function Beranda() {
  // Siswa yang masih login langsung kembali ke ujian, seperti sebelumnya (mis. browser tertutup di tengah ujian).
  if (await siswaLogin()) redirect('/ujian');
  return <PilihPeran />;
}
