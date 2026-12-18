import { Lambang } from './Logo';
import { TombolCetak } from './TombolCetak';
import type { DataCetakBeritaAcara } from '@/lib/pengawas';
import { jam, LABEL_JENIS_UJIAN, tanggal, tanggalJam } from '@/lib/format';
import { AMBANG_PELANGGARAN_BERAT } from '@/lib/kunciLayar';

/** Lembar berita acara pelaksanaan ujian, siap dicetak lewat dialog cetak browser (tanpa dependensi tambahan). */
export function BeritaAcaraCetak({ d }: { d: DataCetakBeritaAcara }) {
  const R = d.rekap;
  const baris: [string, string][] = [
    ['Hari, tanggal', tanggal(d.mulai)],
    ['Waktu', `${jam(d.mulai)}–${jam(d.selesai)} WIB`],
    ['Mata pelajaran', d.mapel],
    ['Jenis ujian', `${LABEL_JENIS_UJIAN[d.jenisUjian] ?? d.jenisUjian}${d.tipe === 'SUSULAN' ? ' (susulan)' : ''}`],
    ['Kelas', d.kelas.join(', ')],
    ['Ruang', d.ruang || '—'],
  ];
  return (
    <>
      <div className="cetak-sembunyi mb-4 flex flex-wrap items-center gap-2">
        <TombolCetak />
        {d.status !== 'FINAL' && <span className="lencana bg-amber-100 text-amber-800">Draf: belum difinalkan pengawas</span>}
      </div>
      <article className="lembar-cetak kartu mx-auto max-w-3xl p-8 text-[15px] leading-relaxed text-slate-900">
        <header className="flex items-center gap-4 border-b-2 border-slate-900 pb-4">
          <Lambang className="h-16 w-16 shrink-0" />
          <div>
            <div className="font-heading text-lg font-bold">SMAS BINA TARUNA</div>
            <div className="text-sm">Berita Acara Pelaksanaan Ujian Berbasis Komputer</div>
          </div>
        </header>
        <h1 className="mt-6 text-center font-heading text-xl font-bold uppercase tracking-wide">Berita Acara Pelaksanaan Ujian</h1>
        <p className="mt-4">Pada hari ini telah dilaksanakan ujian dengan keterangan sebagai berikut:</p>
        <table className="mt-3 w-full">
          <tbody>
            {baris.map(([l, v]) => (
              <tr key={l}>
                <td className="w-48 py-0.5 align-top">{l}</td>
                <td className="w-4 py-0.5 align-top">:</td>
                <td className="py-0.5 font-medium">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2 className="mt-6 font-heading text-base font-bold">Rekap kehadiran peserta</h2>
        <table className="mt-2 w-full border-collapse text-center text-sm">
          <thead>
            <tr>
              {['Terdaftar', 'Hadir tepat waktu', 'Terlambat', 'Tidak hadir', `Pelanggaran ≥ ${AMBANG_PELANGGARAN_BERAT}`].map((h) => (
                <th key={h} className="border border-slate-400 px-2 py-1.5 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="angka">
              {[R.terdaftar, R.hadir, R.terlambat, R.tidakHadir, R.pelanggar].map((n, i) => (
                <td key={i} className="border border-slate-400 px-2 py-1.5">
                  {n}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        <p className="mt-2 text-sm">
          <span className="font-semibold">Peserta tidak hadir:</span>{' '}
          {R.daftarTidakHadir.length ? R.daftarTidakHadir.map((s) => `${s.nama} (${s.kelas}, no. ${s.noUrut})`).join('; ') : 'nihil'}
        </p>

        <h2 className="mt-6 font-heading text-base font-bold">Catatan kejadian selama ujian</h2>
        <p className="mt-2 min-h-[80px] whitespace-pre-wrap rounded border border-slate-300 p-3 text-sm">{d.catatan || 'Ujian berjalan tertib, tidak ada kejadian khusus.'}</p>

        <p className="mt-6">Demikian berita acara ini dibuat dengan sebenarnya.</p>
        <div className="mt-6 grid grid-cols-2 gap-6 sm:grid-cols-3">
          {d.pengawas.map((p, i) => (
            <div key={i} className="text-center text-sm">
              <div>Pengawas {d.pengawas.length > 1 ? i + 1 : ''}</div>
              <div className="h-20" />
              <div className="font-semibold underline underline-offset-2">{p.nama}</div>
              <div className="text-xs">{p.nomor}</div>
            </div>
          ))}
        </div>
        <footer className="mt-8 border-t border-slate-300 pt-2 text-xs text-slate-500">
          {d.status === 'FINAL' ? `Difinalkan ${tanggalJam(d.finalAt)}` : `Draf, terakhir disimpan ${tanggalJam(d.updatedAt)}`}
          {d.pengisi && ` oleh ${d.pengisi}`} · dicetak dari Sistem Ujian Online SMAS Bina Taruna
        </footer>
      </article>
    </>
  );
}
