import { AlertTriangle } from 'lucide-react';
import { labelPeriode, LABEL_SEMESTER, periodeTercakup, type PeriodeTersimpan } from '@/lib/aturanPeriode';
import { tanggalPendek } from '@/lib/format';
import { TombolFormPeriode } from './data/FormPeriode';
import { TombolHapus } from './data/TombolHapus';

const WARNA_SEMESTER = { GANJIL: 'bg-blue-100 text-navy', GENAP: 'bg-emerald-100 text-emerald-700' };

/** Daftar periode semester (P3-04) di halaman Pengaturan. `sesiDiLuar` = jam mulai sesi ujian di luar semua periode, terlama dulu. */
export function KartuPeriode({ daftar, sesiDiLuar, sekarang }: { daftar: PeriodeTersimpan[]; sesiDiLuar: Date[]; sekarang: Date }) {
  const kini = periodeTercakup(sekarang, daftar);
  const peringatan: string[] = [];
  if (!kini) peringatan.push(`Hari ini (${tanggalPendek(sekarang)}) tidak masuk periode mana pun.`);
  if (sesiDiLuar.length) {
    const tanggal = [...new Set(sesiDiLuar.map((d) => tanggalPendek(d)))];
    peringatan.push(`${sesiDiLuar.length} sesi ujian tidak masuk periode mana pun (${tanggal.slice(0, 3).join(', ')}${tanggal.length > 3 ? ', …' : ''}).`);
  }
  return (
    <section className="kartu mb-4 max-w-xl p-5">
      <h2 className="font-bold">Periode semester</h2>
      <p className="mt-1 text-sm text-slate-600">
        Menentukan tahun ajaran dan semester di leger, rekap Excel, kartu peserta, PDF soal, dan beranda siswa. Tanggal mulai dan selesai ikut dihitung, dan periode tidak boleh tumpang tindih.
      </p>
      {peringatan.length > 0 && (
        <div className="mt-3 flex gap-2 rounded-lg bg-amber-50 p-2.5 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            {peringatan.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p className="mt-1 text-xs">Sementara ini dihitung otomatis: Juli–Desember Ganjil, Januari–Juni Genap.</p>
          </div>
        </div>
      )}
      <ul className="mt-3 divide-y divide-slate-100">
        {daftar.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{p.tahunAjaran}</span>
                <span className={`lencana ${WARNA_SEMESTER[p.semester]}`}>{LABEL_SEMESTER[p.semester]}</span>
                {p.id === kini?.id && <span className="lencana bg-emas text-slate-900">Sekarang</span>}
              </div>
              <div className="text-sm text-slate-600">
                {tanggalPendek(p.mulai)} – {tanggalPendek(p.selesai)}
              </div>
            </div>
            <div className="flex gap-2">
              <TombolFormPeriode periode={p} />
              <TombolHapus url={`/api/admin/periode/${p.id}`} nama={labelPeriode(p)} jenis="periode" />
            </div>
          </li>
        ))}
        {daftar.length === 0 && <li className="py-3 text-sm text-slate-500">Belum ada periode.</li>}
      </ul>
      <div className="mt-3">
        <TombolFormPeriode />
      </div>
    </section>
  );
}
