import { notFound, redirect } from 'next/navigation';
import { FormWajibGantiPassword } from '@/components/FormWajibGantiPassword';
import { LoginShell } from '@/components/LoginShell';
import { TombolKeluar } from '@/components/TombolKeluar';
import { BERANDA_PERAN, HALAMAN_LOGIN, Peran, akunLoginPeran } from '@/lib/auth';
import { tahunWIB } from '@/lib/format';
import { getPengaturan } from '@/lib/settings';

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
  if (!akun) redirect(HALAMAN_LOGIN);
  if (!akun.harusGantiPassword) redirect(BERANDA_PERAN[peran]);

  const { judulLogin } = await getPengaturan();
  return (
    <LoginShell judulLogin={judulLogin} tahun={tahunWIB(new Date())}>
      <span className="lencana bg-emas-light text-amber-900">{LABEL_PERAN[peran]}</span>
      <h2 className="mt-2 text-2xl font-bold text-slate-900">Ganti password dahulu</h2>
      <p className="mb-5 mt-6 text-sm text-slate-600">
        Password Anda perlu diganti sebelum bisa memakai aplikasi. Setelah diganti, login di perangkat lain akan diakhiri.
      </p>
      <FormWajibGantiPassword peran={peran} tujuan={BERANDA_PERAN[peran]} />
      <div className="mt-4">
        <TombolKeluar peran={peran} />
      </div>
    </LoginShell>
  );
}
