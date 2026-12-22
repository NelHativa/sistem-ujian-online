'use client';

import { RefreshCw } from 'lucide-react';
import type { CSSProperties } from 'react';
import { type JadwalSesi, susunGarisWaktu, type TitikWaktu } from '@/lib/garisWaktu';
import { formatSisa } from '@/lib/jamServer';

type RingkasPeserta = { terdaftar: number; belumMasuk: number; mengerjakan: number; sudahKumpul: number; tidakHadir: number };

/** Warna mengikuti lencana status di tabel peserta. Nadanya dipilih agar tetap terbedakan bagi yang buta warna di atas biru. */
const BAGIAN: { kunci: Exclude<keyof RingkasPeserta, 'terdaftar'>; label: string; warna: string }[] = [
  { kunci: 'sudahKumpul', label: 'Sudah kumpul', warna: 'bg-emerald-600' },
  { kunci: 'mengerjakan', label: 'Mengerjakan', warna: 'bg-blue-500' },
  { kunci: 'tidakHadir', label: 'Tidak hadir', warna: 'bg-rose-500' },
  { kunci: 'belumMasuk', label: 'Belum masuk', warna: 'bg-white/30' },
];

function kalimatPeserta(fase: string, r: RingkasPeserta) {
  if (fase === 'BELUM_MULAI') return `${r.terdaftar} siswa terdaftar`;
  return `${r.sudahKumpul} dari ${r.terdaftar} siswa ${fase === 'DITUTUP' ? 'mengumpulkan' : 'sudah kumpul'}`;
}

/** Satu batang yang dibagi menurut status peserta, dengan legenda nama. Jumlahnya ada di kartu angka dan saat kursor diarahkan. */
function BatangPeserta({ r }: { r: RingkasPeserta }) {
  const isi = BAGIAN.filter((b) => r[b.kunci] > 0);
  return (
    <>
      <div className="flex gap-0.5" role="img" aria-label={`${isi.map((b) => `${b.label} ${r[b.kunci]}`).join(', ')}, dari ${r.terdaftar} siswa`}>
        {isi.map((b, i) => (
          <span
            key={b.kunci}
            className="flex h-6 min-w-1 basis-0 items-center"
            style={{ flexGrow: r[b.kunci] }}
            title={`${b.label}: ${r[b.kunci]} siswa (${Math.round((r[b.kunci] / r.terdaftar) * 100)}%)`}
          >
            <span className={`h-2 w-full ${b.warna} ${i === 0 ? 'rounded-l-full' : ''} ${i === isi.length - 1 ? 'rounded-r-full' : ''}`} />
          </span>
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-blue-100">
        {isi.map((b) => (
          <li key={b.kunci} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${b.warna}`} /> {b.label}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Garis waktu: mendatar di layar lebar, menurun di HP. `--isi` = bagian ruas yang sudah berjalan. */
function GarisWaktu({ titik, jam }: { titik: TitikWaktu[]; jam: (iso: string) => string }) {
  return (
    <ol className="sm:flex" aria-label="Garis waktu sesi">
      {titik.map((t, i) => {
        const akhir = i === titik.length - 1;
        return (
          <li
            key={t.kunci}
            className={`relative pb-3 pl-6 last:pb-0 sm:pb-0 sm:pl-0 sm:pt-6 ${akhir ? '' : t.kunci === 'MULAI' ? 'sm:flex-[1.8]' : 'sm:flex-1'}`}
            style={{ '--isi': `${t.isi * 100}%` } as CSSProperties}
          >
            {!akhir && (
              <span className="absolute -bottom-2 left-[5px] top-2 w-0.5 bg-white/25 sm:-right-1.5 sm:bottom-auto sm:left-1.5 sm:top-[5px] sm:h-0.5 sm:w-auto">
                <span className="block h-[var(--isi)] w-full bg-white sm:h-full sm:w-[var(--isi)]" />
                {t.isi > 0 && t.isi < 1 && (
                  <span className="absolute -left-1 top-[var(--isi)] h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-emas ring-4 ring-emas/30 sm:-top-1 sm:left-[var(--isi)] sm:-translate-x-1/2 sm:translate-y-0" />
                )}
              </span>
            )}
            <span className={`absolute left-0 top-0.5 h-3 w-3 rounded-full border-2 sm:top-0 ${t.lewat ? 'border-white bg-white' : 'border-blue-200/70 bg-navy-dark'}`} />
            <span className="flex items-baseline gap-2 sm:block sm:pr-3">
              <span className="angka block font-mono text-sm font-semibold leading-tight">{jam(t.waktu)}</span>
              <span className="block text-xs text-blue-200">{t.label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Panel waktu di Pantau (admin dan guru pengawas): fase, hitung mundur, peserta menurut status, dan garis waktu sesi.
 * Hanya menampilkan data respons pantau; `sekarang` = jam server (ms), `target` = jam yang dihitung mundur.
 */
export function PanelWaktuSesi({
  jadwal,
  fase,
  labelFase,
  ringkas,
  sekarang,
  target,
  labelTarget,
  jam,
}: {
  jadwal: JadwalSesi;
  fase: string;
  labelFase: string;
  ringkas: RingkasPeserta;
  sekarang: number;
  target: string;
  labelTarget: string;
  jam: (iso: string) => string;
}) {
  const ditutup = fase === 'DITUTUP';
  return (
    <section className="corak-kawung flex flex-1 flex-col justify-between gap-5 rounded-2xl p-4 text-white [--corak:.55] sm:p-5" aria-label="Waktu dan peserta sesi">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`lencana ${fase === 'BERLANGSUNG' ? 'bg-blue-100 text-navy' : ditutup ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-800'}`}>{labelFase}</span>
        <span className="flex items-center gap-1 text-xs text-blue-200">
          <RefreshCw className="h-3 w-3" /> diperbarui tiap 5 detik
        </span>
      </div>
      <div className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end sm:gap-10">
        <div>
          <p className="text-sm text-blue-200 first-letter:uppercase">{ditutup ? 'batas kumpul' : labelTarget}</p>
          <p className="angka mt-1 font-mono text-5xl font-bold leading-none">
            {ditutup ? jam(jadwal.batasKumpul) : formatSisa(Date.parse(target) - sekarang)}
            {ditutup && <span className="ml-2 font-sans text-base font-medium text-blue-200">WIB</span>}
          </p>
        </div>
        <div>
          <p className="font-heading text-lg font-bold leading-tight">{kalimatPeserta(fase, ringkas)}</p>
          <BatangPeserta r={ringkas} />
        </div>
      </div>
      <GarisWaktu titik={susunGarisWaktu(jadwal, sekarang, ditutup)} jam={jam} />
    </section>
  );
}
