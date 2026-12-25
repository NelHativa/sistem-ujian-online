import { redirect } from 'next/navigation';
import { JudulHalaman } from '@/components/StafShell';
import { FormPengaturan } from '@/components/admin/FormPengaturan';
import { KartuPeriode } from '@/components/admin/KartuPeriode';
import { LABEL_SEMESTER } from '@/lib/aturanPeriode';
import { wajibAdmin } from '@/lib/auth';
import { daftarPeriode, periodeUntuk, sesiDiLuarPeriode } from '@/lib/periode';
import { getPengaturan } from '@/lib/settings';

export default async function Pengaturan() {
  const { admin } = await wajibAdmin();
  if (admin.peran !== 'UTAMA') redirect('/admin/beranda');
  const now = new Date();
  const [t, daftar] = await Promise.all([getPengaturan(), daftarPeriode()]);
  const sesiDiLuar = await sesiDiLuarPeriode(daftar);
  const periode = periodeUntuk(now, daftar);
  return (
    <>
      <JudulHalaman judul="Pengaturan global" sub={`${t.namaSekolah} · Tahun ajaran ${periode.tahunAjaran} · Semester ${LABEL_SEMESTER[periode.semester]}`} />
      <div className="grid gap-4 lg:grid-cols-2">
        <KartuPeriode daftar={daftar} sesiDiLuar={sesiDiLuar} sekarang={now} />
        <FormPengaturan
          awal={{
            toleransiEditMenit: t.toleransiEditMenit,
            durasiUnggahFotoMenit: t.durasiUnggahFotoMenit,
            suaraSirine: t.suaraSirine,
            gantiPasswordAktif: t.gantiPasswordAktif,
            judulLogin: t.judulLogin,
          }}
        />
      </div>
    </>
  );
}
