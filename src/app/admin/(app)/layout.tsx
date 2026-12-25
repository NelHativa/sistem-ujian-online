import { StafShell } from '@/components/StafShell';
import { wajibAdmin } from '@/lib/auth';
import { sebutanAdmin } from '@/lib/dataMasterTampilan';
import { prisma } from '@/lib/db';
import { getPengaturan } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const { admin, grupIds } = await wajibAdmin();
  const { gantiPasswordAktif } = await getPengaturan();
  const grup = await prisma.grupKelas.findMany({ where: { id: { in: grupIds } } });
  const menu = [
    { href: '/admin/beranda', label: 'Jadwal & Pemantauan' },
    { href: '/admin/sesi/baru', label: 'Buat sesi' },
    { href: '/admin/data', label: 'Data master' },
    { href: '/admin/leger', label: 'Daftar nilai' },
  ];
  if (admin.peran === 'UTAMA') menu.push({ href: '/admin/pengaturan', label: 'Pengaturan' }, { href: '/admin/kesehatan', label: 'Kesehatan sistem' });
  return (
    <StafShell peran="ADMIN" nama={sebutanAdmin(admin.peran, grup.map((g) => g.nama))} menu={menu} gantiPassword={gantiPasswordAktif}>
      {children}
    </StafShell>
  );
}
