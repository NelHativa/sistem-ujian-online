import { notFound } from 'next/navigation';
import { JudulHalaman } from '@/components/StafShell';
import { FormSesi } from '@/components/admin/FormSesi';
import { aksesSesiAdmin } from '@/lib/adminApi';
import { prisma } from '@/lib/db';
import { isoTanggalWIB, jam } from '@/lib/format';
import { GalatApi } from '@/lib/galatApi';
import { daftarGuruPilihan } from '@/lib/pengawas';
import { getPengaturan } from '@/lib/settings';
import { bukaMasuk } from '@/lib/waktu';

export const dynamic = 'force-dynamic';

/** Ubah sesi (Raka #11). Aturan apa yang masih boleh diubah ditegakkan di server (ubahSesi.ts); halaman ini hanya menonaktifkan isian yang pasti ditolak. */
export default async function UbahSesi({ params }: { params: Promise<{ id: string }> }) {
  let r;
  try {
    r = await aksesSesiAdmin(Number((await params).id));
  } catch (e) {
    if (e instanceof GalatApi) notFound();
    throw e;
  }
  const { sesi: s, grupIds } = r;
  const now = new Date();
  const [kelas, pengawas, adaMasuk, t] = await Promise.all([
    prisma.kelas.findMany({ where: { grupId: { in: grupIds } }, include: { _count: { select: { siswa: { where: { status: 'AKTIF' } } } } }, orderBy: { nama: 'asc' } }),
    prisma.pengawasSesi.findMany({ where: { sesiId: s.id }, select: { guruId: true } }),
    prisma.pesertaSesi.count({ where: { sesiId: s.id, OR: [{ jamMasuk: { not: null } }, { masukRuangTungguAt: { not: null } }] } }),
    getPengaturan(),
  ]);
  const tingkat = [...new Set(kelas.map((k) => k.tingkat))];
  const paket = await prisma.paketSoal.findMany({
    where: { OR: [{ tingkat: { in: tingkat } }, { id: s.paketId }] },
    include: { mapel: true, guru: true, _count: { select: { soal: true } } },
    orderBy: { id: 'asc' },
  });
  const judul = `${s.paket.mapel.nama} · ${s.kelas.map((k) => k.kelas.nama).join(', ')}`;
  return (
    <>
      <JudulHalaman judul="Ubah sesi ujian" sub={`${judul} · ${jam(s.mulai)}–${jam(s.selesai)} WIB`} />
      {s.ditutupAt ? (
        <div className="kartu max-w-2xl p-5 text-sm text-slate-600">Sesi ini sudah ditutup, jadi tidak dapat diubah lagi.</div>
      ) : (
        <FormSesi
          kelas={kelas.map((k) => ({ id: k.id, nama: k.nama, tingkat: k.tingkat, jumlah: k._count.siswa, grupId: k.grupId }))}
          paket={paket.map((p) => ({ id: p.id, judul: p.judul, tingkat: p.tingkat, status: p.status, guru: p.guru.nama, soal: p._count.soal }))}
          guru={await daftarGuruPilihan()}
          tanggalAwal={isoTanggalWIB(s.mulai)}
          batasDefault={t.batasTerlambatDefault}
          ubah={{
            sesiId: s.id,
            paketId: s.paketId,
            kelasIds: s.kelas.map((k) => k.kelasId),
            namaKelas: s.kelas.map((k) => k.kelas.nama),
            tanggal: isoTanggalWIB(s.mulai),
            mulai: jam(s.mulai),
            selesai: jam(s.selesai),
            batas: s.batasTerlambatMenit,
            ruang: s.ruang ?? '',
            pengawasIds: pengawas.map((p) => p.guruId),
            kunciIsi: now >= bukaMasuk(s) || adaMasuk > 0,
            kunciMulai: now >= s.mulai,
            susulan: s.tipe === 'SUSULAN',
          }}
        />
      )}
    </>
  );
}
