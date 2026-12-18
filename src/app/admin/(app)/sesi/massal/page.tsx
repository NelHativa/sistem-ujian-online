import { JudulHalaman } from '@/components/StafShell';
import { JadwalMassal } from '@/components/admin/JadwalMassal';
import { wajibAdmin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isoTanggalWIB } from '@/lib/format';
import { daftarGuruPilihan } from '@/lib/pengawas';
import { getPengaturan } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export default async function JadwalMassalHalaman() {
  const { grupIds } = await wajibAdmin();
  const kelas = await prisma.kelas.findMany({ where: { grupId: { in: grupIds } }, include: { _count: { select: { siswa: { where: { status: 'AKTIF' } } } } }, orderBy: { nama: 'asc' } });
  const tingkat = [...new Set(kelas.map((k) => k.tingkat))];
  const paket = await prisma.paketSoal.findMany({ where: { tingkat: { in: tingkat } }, include: { mapel: true, guru: true, _count: { select: { soal: true } } }, orderBy: { id: 'asc' } });
  const t = await getPengaturan();
  return (
    <>
      <JudulHalaman judul="Jadwal massal" sub="Buat banyak sesi Reguler sekaligus dalam satu tabel. Token 6 digit dibuat otomatis untuk setiap sesi." />
      <JadwalMassal
        kelas={kelas.map((k) => ({ id: k.id, nama: k.nama, tingkat: k.tingkat, jumlah: k._count.siswa, grupId: k.grupId }))}
        paket={paket.map((p) => ({ id: p.id, judul: p.judul, tingkat: p.tingkat, status: p.status, guru: p.guru.nama, soal: p._count.soal }))}
        guru={await daftarGuruPilihan()}
        tanggalAwal={isoTanggalWIB(new Date())}
        batasDefault={t.batasTerlambatDefault}
      />
    </>
  );
}
