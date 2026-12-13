import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/LoginForm';
import { LoginShell } from '@/components/LoginShell';
import { siswaLogin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Login siswa. Sebelumnya di `/`; sejak Saran #1, `/` menjadi halaman pilih peran. */
export default async function LoginSiswa() {
  if (await siswaLogin()) redirect('/ujian');
  return (
    <LoginShell judul="Masuk sebagai siswa" peranLabel="Siswa" tautan={[{ href: '/', label: 'Kembali ke pilihan login' }]}>
      <LoginForm
        peran="SISWA"
        labelId="NISN"
        placeholderId="10 digit NISN"
        labelPassword="Password"
        placeholderPassword="Tanggal lahir, mis. 20100315"
        bantuan="Belum punya NISN? Masukkan NIS. Password adalah tanggal lahir dengan format TahunBulanTanggal (YYYYMMDD)."
      />
    </LoginShell>
  );
}
