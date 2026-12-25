import { redirect } from 'next/navigation';
import { HalamanLogin } from '@/components/HalamanLogin';
import { BERANDA_PERAN, guruLogin, siswaLogin } from '@/lib/auth';
import { tahunWIB } from '@/lib/format';
import { getPengaturan } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/** Halaman utama sekaligus satu-satunya halaman login (Saran #13). Alamat lama `/siswa` dan `/guru` dialihkan ke sini (next.config.ts). */
export default async function Beranda() {
  // Siswa dan guru yang masih login langsung kembali ke halamannya (mis. browser tertutup di tengah ujian).
  if (await siswaLogin()) redirect(BERANDA_PERAN.SISWA);
  if (await guruLogin()) redirect(BERANDA_PERAN.GURU);
  const { judulLogin } = await getPengaturan();
  return <HalamanLogin judulLogin={judulLogin} tahun={tahunWIB(new Date())} />;
}
