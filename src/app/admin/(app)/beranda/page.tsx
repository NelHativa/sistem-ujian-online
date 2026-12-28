import { AlertTriangle, CalendarPlus, ChevronRight, Plus } from 'lucide-react';
import Link from 'next/link';
import { DaftarKelas } from '@/components/DaftarKelas';
import { LencanaStatusPaket } from '@/components/LencanaStatusPaket';
import { JudulHalaman } from '@/components/StafShell';
import { HapusSesi } from '@/components/admin/HapusSesi';
import { KartuPembersihan } from '@/components/admin/KartuPembersihan';
import { CentangKelompok, CentangSesi, PilihanSesi } from '@/components/admin/PilihSesi';
import { wajibAdmin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isoTanggalWIB, jam, tanggal } from '@/lib/format';
import { AMBANG_PELANGGARAN_BERAT, pelanggaranBerat } from '@/lib/kunciLayar';
import { getPengaturan } from '@/lib/settings';
import { FaseSesi, LABEL_FASE, faseSesi, toleransiSesi } from '@/lib/waktu';

const WARNA_FASE: Record<FaseSesi, string> = {
  BELUM_MULAI: 'bg-slate-100 text-slate-700',
  BERLANGSUNG: 'bg-blue-100 text-navy',
  TOLERANSI_EDIT: 'bg-amber-100 text-amber-800',
  TOLERANSI_KUMPUL: 'bg-amber-100 text-amber-800',
  DITUTUP: 'bg-slate-200 text-slate-600',
};

/** Lebar tetap tiap kolom, supaya kolom di tabel semua tanggal sejajar. Mapel dan Paket soal membagi sisa lebarnya. */
const LEBAR_KOLOM = ['w-10', 'w-[120px]', '', 'w-[190px]', '', 'w-[104px]', 'w-[152px]', 'w-[132px]', 'w-[208px]'];

export default async function BerandaAdmin() {
  const { admin, grupIds } = await wajibAdmin();
  const t = await getPengaturan();
  const now = new Date();
  const sesi = await prisma.sesiUjian.findMany({
    where: { kelas: { some: { kelas: { grupId: { in: grupIds } } } } },
    include: {
      kelas: { include: { kelas: true } },
      paket: { include: { mapel: true, guru: true } },
      peserta: { select: { jamMasuk: true, jamKumpul: true, pelanggaran: true, kehadiran: true, masukRuangTungguAt: true } },
      beritaAcara: { select: { status: true } },
    },
    orderBy: { mulai: 'asc' },
  });
  // Raka #11: sesi yang punya susulan tidak bisa dihapus.
  const punyaSusulan = new Set(
    (await prisma.sesiUjian.findMany({ where: { sesiIndukId: { in: sesi.map((s) => s.id) } }, select: { sesiIndukId: true }, distinct: ['sesiIndukId'] })).map((s) => s.sesiIndukId),
  );
  const grup = new Map<string, typeof sesi>();
  for (const s of sesi) {
    const k = isoTanggalWIB(s.mulai);
    grup.set(k, [...(grup.get(k) ?? []), s]);
  }
  const hariIni = isoTanggalWIB(now);
  const urutan = [...grup.keys()].sort((a, b) => (a === hariIni ? -1 : b === hariIni ? 1 : a < hariIni && b >= hariIni ? 1 : b < hariIni && a >= hariIni ? -1 : a.localeCompare(b)));

  return (
    <>
      <JudulHalaman
        judul="Jadwal sesi ujian"
        aksi={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/sesi/massal" className="btn-garis">
              <CalendarPlus className="h-4 w-4" /> Jadwal massal
            </Link>
            <Link href="/admin/sesi/baru" className="btn-primer">
              <Plus className="h-4 w-4" /> Buat sesi
            </Link>
          </div>
        }
      />
      {admin.peran === 'UTAMA' && <KartuPembersihan />}
      <PilihanSesi ids={sesi.map((s) => s.id)}>
        {urutan.map((tgl) => (
          <section key={tgl} className="mb-6">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
              {tanggal(grup.get(tgl)![0].mulai)} {tgl === hariIni && <span className="lencana bg-emas text-slate-900">Hari ini</span>}
            </h2>
            <div className="kartu overflow-x-auto">
              <table className="tabel min-w-[1180px] table-fixed">
                <colgroup>
                  {LEBAR_KOLOM.map((lebar, i) => (
                    <col key={i} className={lebar} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    <th>
                      <CentangKelompok ids={grup.get(tgl)!.map((s) => s.id)} label={`Pilih semua sesi ${tanggal(grup.get(tgl)![0].mulai)}`} />
                    </th>
                    <th>Waktu</th>
                    <th>Mapel</th>
                    <th>Kelas</th>
                    <th>Paket soal</th>
                    <th>Token</th>
                    <th>Status</th>
                    <th>Peserta</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {grup.get(tgl)!.map((s) => {
                    const fase = faseSesi(s, toleransiSesi(s, t), now);
                    const final = s.paket.status === 'FINAL';
                    const kumpul = s.peserta.filter((p) => p.jamKumpul).length;
                    const masuk = s.peserta.filter((p) => p.jamMasuk).length;
                    const merah = s.peserta.filter((p) => pelanggaranBerat(p.pelanggaran)).length;
                    // Tombol hapus hanya selama belum ada siswa yang masuk; server memeriksa ulang di dalam transaksinya.
                    const bolehHapus =
                      !s.peserta.some((p) => p.jamMasuk || p.masukRuangTungguAt) && !punyaSusulan.has(s.id) && s.beritaAcara?.status !== 'FINAL';
                    const ketMerah = `${merah} siswa dengan ${AMBANG_PELANGGARAN_BERAT} pelanggaran atau lebih`;
                    return (
                      <tr key={s.id} className={final ? 'hover:bg-slate-50' : 'bg-rose-50'}>
                        <td>
                          <CentangSesi id={s.id} label={`${jam(s.mulai)} ${s.paket.mapel.nama} ${s.kelas.map((k) => k.kelas.nama).join(', ')}`} />
                        </td>
                        <td className="angka whitespace-nowrap font-mono text-sm">
                          {jam(s.mulai)}–{jam(s.selesai)}
                        </td>
                        <td>
                          <div className="font-semibold">{s.paket.mapel.nama}</div>
                          <div className="text-xs text-slate-500">
                            {s.paket.jenisUjian}
                            {s.tipe === 'SUSULAN' && <span className="ml-1 lencana bg-violet-100 text-violet-700">Susulan</span>}
                          </div>
                        </td>
                        <td className="text-sm">
                          <DaftarKelas kelas={s.kelas.map((k) => k.kelas)} ruang={s.ruang} />
                        </td>
                        <td>
                          <LencanaStatusPaket status={s.paket.status} mendesak />
                          <div className="mt-0.5 text-xs text-slate-500">{s.paket.guru.nama}</div>
                        </td>
                        <td className="angka font-mono text-base font-bold tracking-widest text-navy">{s.token}</td>
                        <td>
                          <span className={`lencana ${WARNA_FASE[fase]}`}>{LABEL_FASE[fase]}</span>
                        </td>
                        <td className="angka whitespace-nowrap text-sm">
                          {masuk}/{s.peserta.length} masuk
                          <br />
                          {kumpul} kumpul
                          {merah > 0 && (
                            <span role="img" aria-label={ketMerah} title={ketMerah} className="ml-2 inline-flex items-center gap-1 align-bottom font-semibold text-rose-600">
                              <AlertTriangle className="h-4 w-4" /> {merah}
                            </span>
                          )}
                        </td>
                        <td className="text-right">
                          <div className="flex justify-end gap-1">
                            {bolehHapus && <HapusSesi sesiId={s.id} judul={`${s.paket.mapel.nama} · ${s.kelas.map((k) => k.kelas.nama).join(', ')}`} kecil />}
                            <Link href={`/admin/sesi/${s.id}`} className="btn-garis btn-kecil">
                              {fase === 'DITUTUP' ? 'Hasil' : 'Pantau'} <ChevronRight className="h-4 w-4" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </PilihanSesi>
      {!sesi.length && <div className="kartu p-10 text-center text-slate-500">Belum ada sesi untuk grup Anda.</div>}
    </>
  );
}
