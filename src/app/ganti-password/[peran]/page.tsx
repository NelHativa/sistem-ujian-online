import { notFound, redirect } from 'next/navigation';
import { FormWajibGantiPassword } from '@/components/FormWajibGantiPassword';
import { LoginShell } from '@/components/LoginShell';
import { TombolKeluar } from '@/components/TombolKeluar';
import { BERANDA_PERAN, LOGIN_PERAN, Peran, akunLoginPeran } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const LABEL_PERAN: Record<Peran, string> = { SISWA: 'Siswa', GURU: 'Guru', ADMIN: 'Admin' };

function peranDariSegmen(segmen: string): Peran | null {
  switch (segmen) {
    case 'siswa':
      return 'SISWA';
    case 'guru':
      return 'GURU';
    case 'admin':
      return 'ADMIN';
    default:
      return null;
  }
}

/** Halaman ini memakai akunLoginPeran (bukan wajib*), supaya redirect wajib ganti password tidak berputar. */
export default async function HalamanGantiPassword({ params }: { params: Promise<{ peran: string }> }) {
  const peran = peranDariSegmen((await params).peran);
  if (!peran) notFound();
  const akun = await akunLoginPeran(peran);
  if (!akun) redirect(LOGIN_PERAN[peran]);
  if (!akun.harusGantiPassword) redirect(BERANDA_PERAN[peran]);

  return (
    <LoginShell judul="Ganti password dahulu" peranLabel={LABEL_PERAN[peran]} tautan={[]}>
      <p className="mb-5 text-sm text-slate-600">
        Password Anda perlu diganti sebelum bisa memakai aplikasi. Setelah diganti, login di perangkat lain akan diakhiri.
      </p>
      <FormWajibGantiPassword peran={peran} tujuan={BERANDA_PERAN[peran]} />
      <div className="mt-4">
        <TombolKeluar peran={peran} />
      </div>
    </LoginShell>
  );
}
