import { ArrowLeft, CalendarDays, ChartColumn, Download, FileClock, ListChecks, Paperclip, Pencil } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JudulHalaman } from '@/components/StafShell';
import { PanelKunciNilai } from '@/components/guru/PanelKunciNilai';
import { PitaRincianDihapus } from '@/components/guru/RincianDihapus';
import { alasanTolakKunci } from '@/lib/aturanNilai';
import { mengampuKelas } from '@/lib/aturanPenugasan';
import { wajibGuru } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { idInduk, kunciNilaiKelas, riwayatKunci } from '@/lib/kunciNilai';
import { jumlahLampiran } from '@/lib/lampiranHitungan';
import { angkaDesimal, jam, LABEL_CARA_KUMPUL, LABEL_KEHADIRAN, tanggal } from '@/lib/format';
import { idSah } from '@/lib/idParam';
import { pelanggaranBerat } from '@/lib/kunciLayar';
import { rekapKelas } from '@/lib/rekap';

export default async function PesertaKelas({ params, searchParams }: { params: Promise<{ sesiId: string }>; searchParams: Promise<{ kelas?: string }> }) {
  const { guru } = await wajibGuru();
  const sesiId = Number((await params).sesiId);
  const kelasId = Number((await searchParams).kelas);
  if (!idSah(sesiId)) notFound();
  const sesi = await prisma.sesiUjian.findUnique({ where: { id: sesiId }, include: { paket: true } });
  if (!sesi || !sesi.ditutupAt || !mengampuKelas(guru.penugasan, kelasId, sesi.paket.mapelId)) notFound();
  // P3-47: rekap, status kunci, dan riwayat kunci dimuat bersamaan; daftar esai diambil dari soal rekap.
  const [r, kunci, riwayat] = await Promise.all([rekapKelas(sesiId, kelasId), kunciNilaiKelas(sesi, kelasId), riwayatKunci(idInduk(sesi), kelasId)]);
  const dihapus = sesi.rincianDihapusAt !== null;
  const esai = dihapus ? [] : r.soal.filter((s) => s.tipe === 'ESAI');
  const alasanTolak = alasanTolakKunci(
    r.baris.map((b) => ({ nama: b.siswa.nama, jamMasuk: b.jamMasuk, nilaiAkhir: b.nilaiAkhir })),
    r.semuaSesi.filter((x) => x.tipe === 'SUSULAN' && !x.ditutupAt).length,
  );
  const lampiran = await jumlahLampiran(r.baris.map((b) => b.pesertaId));
  const warna: Record<string, string> = { HADIR: 'text-emerald-700', TERLAMBAT: 'text-amber-700', TIDAK_HADIR: 'text-rose-700', BELUM: 'text-slate-500' };
  return (
    <>
      <Link href="/guru/koreksi" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Daftar koreksi
      </Link>
      <JudulHalaman
        judul={`${r.sesi.paket.mapel.nama} · ${r.kelas.nama}`}
        sub={
          <span className="flex flex-wrap gap-2 pt-1">
            <span className="lencana bg-navy-light text-navy">{r.sesi.paket.jenisUjian}</span>
            <span className="lencana bg-white font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
              <CalendarDays className="h-3.5 w-3.5 text-navy" /> {tanggal(r.sesi.mulai)}
            </span>
          </span>
        }
        aksi={
          <>
            {!dihapus && (
              <Link href={`/guru/koreksi/${sesiId}/analisis?kelas=${kelasId}`} className="btn-garis">
                <ChartColumn className="h-4 w-4" /> Analisis butir
              </Link>
            )}
            <a href={`/api/rekap?sesiId=${sesiId}&kelasId=${kelasId}`} className="btn-emas">
              <Download className="h-4 w-4" /> Ekspor Excel
            </a>
          </>
        }
      />
      {dihapus ? (
        <PitaRincianDihapus />
      ) : (
        <PanelKunciNilai sesiId={idInduk(sesi)} kelasId={kelasId} terkunci={kunci ? { sejak: kunci.sejak.toISOString(), oleh: kunci.oleh } : null} alasanTolak={alasanTolak} riwayat={riwayat} />
      )}
      {esai.length > 0 && (
        <div className="kartu mb-4 flex flex-wrap items-center gap-2 p-3">
          <ListChecks className="h-4 w-4 text-navy" />
          <span className="text-sm font-medium">Koreksi esai per nomor (semua siswa sekaligus):</span>
          {esai.map((s) => (
            <Link key={s.id} href={`/guru/koreksi/${sesiId}/nomor/${s.id}?kelas=${kelasId}`} className="btn-garis btn-kecil">
              Esai {s.nomor}
            </Link>
          ))}
        </div>
      )}
      <div className="kartu overflow-x-auto">
        <table className="tabel">
          <thead>
            <tr>
              <th>No</th>
              <th>Nama</th>
              <th>Kehadiran</th>
              <th>Kumpul</th>
              <th>Dijawab</th>
              <th>Skor objektif</th>
              <th>Nilai saran</th>
              <th>Nilai akhir</th>
              <th>Pelanggaran</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {r.baris.map((b) => (
              <tr key={b.pesertaId} className="hover:bg-slate-50">
                <td className="angka text-slate-500">{b.siswa.noUrut}</td>
                <td>
                  <div className="font-semibold">{b.siswa.nama}</div>
                  {b.tipeSesi === 'SUSULAN' && <span className="lencana bg-violet-100 text-violet-700">Susulan</span>}
                </td>
                <td className={`text-sm font-medium ${warna[b.kehadiran]}`}>
                  {LABEL_KEHADIRAN[b.kehadiran]}
                  {b.jamMasuk && <div className="angka text-xs font-normal text-slate-500">{jam(b.jamMasuk)}</div>}
                </td>
                <td className="text-sm">
                  {b.jamKumpul ? (
                    <>
                      <span className="angka">{jam(b.jamKumpul)}</span>
                      <div className="text-xs text-slate-500">{LABEL_CARA_KUMPUL[b.caraKumpul ?? '']}</div>
                      {lampiran.get(b.pesertaId) ? (
                        <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-navy" title="Foto/PDF lembar hitungan">
                          <Paperclip className="h-3 w-3" /> {lampiran.get(b.pesertaId)} lampiran
                        </div>
                      ) : null}
                    </>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="angka">{b.jamMasuk && b.dijawab !== null ? `${b.dijawab}/${b.totalSoal}` : '—'}</td>
                <td className="angka">{b.jamMasuk && b.skorObjektif !== null ? `${angkaDesimal(b.skorObjektif)}/${b.totalObjektif}` : '—'}</td>
                <td className="angka font-semibold text-slate-600">{b.nilaiSaran ?? '—'}</td>
                <td>
                  {b.nilaiAkhir != null ? (
                    <span className="angka inline-flex h-8 min-w-[40px] items-center justify-center rounded-lg bg-navy px-2 font-heading font-bold text-white">{b.nilaiAkhir}</span>
                  ) : b.jamMasuk ? (
                    <span className="lencana bg-amber-100 text-amber-800">Belum</span>
                  ) : (
                    '—'
                  )}
                </td>
                <td>
                  <span className={`angka font-bold ${pelanggaranBerat(b.pelanggaran) ? 'text-rose-600' : b.pelanggaran ? 'text-amber-700' : 'text-slate-400'}`}>{b.pelanggaran}</span>
                </td>
                <td>
                  <div className="flex justify-end gap-1">
                    {b.jamMasuk && !b.rincianDihapus && (
                      <Link href={`/guru/koreksi/${b.sesiId}/${b.pesertaId}?kelas=${kelasId}&dari=${sesiId}`} className="btn-primer btn-kecil">
                        <Pencil className="h-3.5 w-3.5" /> {kunci ? 'Lihat' : 'Koreksi'}
                      </Link>
                    )}
                    <Link href={`/guru/log/${b.pesertaId}`} className="btn-garis btn-kecil">
                      <FileClock className="h-3.5 w-3.5" /> Log
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
