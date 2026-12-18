'use client';

import { useEffect, useRef, useState } from 'react';
import { kirimJson } from '@/components/kirimData';
import type { Pemeriksaan } from '@/lib/aturanKesehatan';
import { jam, tanggalJam, ukuranBerkas } from '@/lib/format';
import type { DataKesehatan } from '@/lib/kesehatan';
import { pollingSaatTampak } from '@/lib/pollingTampak';

const INTERVAL_MS = 15_000;

type Tingkat = 'baik' | 'merah' | 'gagal' | 'info';
const WARNA: Record<Tingkat, string> = {
  baik: 'bg-emerald-100 text-emerald-700',
  merah: 'bg-rose-600 text-white',
  gagal: 'bg-amber-100 text-amber-800',
  info: 'bg-slate-100 text-slate-600',
};
const LABEL: Record<Tingkat, string> = { baik: 'Baik', merah: 'Perlu tindakan', gagal: 'Gagal diperiksa', info: 'Info' };

function lama(detik: number) {
  if (detik < 90) return `${Math.round(detik)} detik`;
  if (detik < 5400) return `${Math.round(detik / 60)} menit`;
  if (detik < 172_800) return `${Math.round(detik / 3600)} jam`;
  return `${Math.round(detik / 86_400)} hari`;
}

const ukuran = (byte: number) => (byte >= 1024 ** 3 ? `${(byte / 1024 ** 3).toFixed(1).replace('.', ',')} GB` : ukuranBerkas(byte));

function Baris({ judul, tingkat, children }: { judul: string; tingkat: Tingkat; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-1 py-3">
      <div className="w-48 shrink-0 font-semibold">{judul}</div>
      <div className="min-w-0 flex-1 text-sm text-slate-700">{children}</div>
      <span className={`lencana ${WARNA[tingkat]}`}>{LABEL[tingkat]}</span>
    </li>
  );
}

/** Baris untuk satu pemeriksaan: bila gagal, pesannya yang tampil, pemeriksaan lain tidak terpengaruh. */
function BarisPeriksa<T>({ judul, hasil, tingkat, isi }: { judul: string; hasil: Pemeriksaan<T>; tingkat?: (n: T) => Tingkat; isi: (n: T) => React.ReactNode }) {
  if (!hasil.ok) return <Baris judul={judul} tingkat="gagal">{hasil.pesan}</Baris>;
  return (
    <Baris judul={judul} tingkat={tingkat?.(hasil.nilai) ?? 'info'}>
      {isi(hasil.nilai)}
    </Baris>
  );
}

/** Raka #14: ringkasan kesehatan sistem, dimuat ulang tiap 15 detik selama tab terlihat. */
export function PanelKesehatan({ awal }: { awal: DataKesehatan }) {
  const [d, setD] = useState(awal);
  const [galat, setGalat] = useState<string | null>(null);

  const pertama = useRef(true);
  const berjalan = useRef(false);

  useEffect(
    () =>
      pollingSaatTampak(async () => {
        // Data pertama sudah dibawa SSR, dan putaran baru tidak dimulai selama permintaan sebelumnya belum selesai.
        if (pertama.current) {
          pertama.current = false;
          return;
        }
        if (berjalan.current) return;
        berjalan.current = true;
        try {
          const r = await kirimJson<DataKesehatan>('/api/admin/kesehatan', 'GET');
          if (r.ok) {
            setD(r.isi);
            setGalat(null);
          } else setGalat(r.pesan);
        } finally {
          berjalan.current = false;
        }
      }, INTERVAL_MS),
    [],
  );

  return (
    <>
      {galat && <p role="status" aria-live="polite" className="mb-3 rounded-lg bg-amber-50 p-2.5 text-sm text-amber-900">Gagal memperbarui: {galat} Data di bawah dari {jam(d.waktu, true)}.</p>}
      <section className="kartu p-5">
        <ul className="divide-y divide-slate-100">
          <BarisPeriksa
            judul="Penjadwal"
            hasil={d.penjadwal}
            tingkat={(p) => (p.merah ? 'merah' : 'baik')}
            isi={(p) =>
              p.terakhir === null ? (
                'Belum pernah ada detak. Jalankan penjadwal (npm run penjadwal bila PENJADWAL_TERPISAH=1).'
              ) : (
                <>
                  Detak terakhir {lama(p.umurDetik ?? 0)} lalu ({jam(p.terakhir, true)}){p.mode && <>, mode {p.mode === 'terpisah' ? 'proses terpisah' : 'di dalam aplikasi'}</>}.
                  {p.merah && ' Lebih dari 30 detik: sesi tidak ditutup dan siswa tidak dikumpulkan otomatis.'}
                </>
              )
            }
          />
          <BarisPeriksa judul="Siswa online" hasil={d.siswaOnline} isi={(n) => `${n} siswa sedang mengerjakan dan terhubung dalam 25 detik terakhir.`} />
          <BarisPeriksa
            judul="Sesi"
            hasil={d.sesi}
            tingkat={(s) => (s.telat.length ? 'merah' : 'baik')}
            isi={(s) => (
              <>
                {s.berlangsung} sesi sedang berlangsung.
                {s.telat.length > 0 && (
                  <ul className="mt-1 list-disc pl-5">
                    {s.telat.map((t) => (
                      <li key={t.id}>
                        Telat ditutup: {t.mapel} · {t.kelas} (selesai {tanggalJam(t.selesai)})
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          />
          <BarisPeriksa judul="Ukuran database" hasil={d.database} isi={(x) => ukuran(x.ukuran)} />
          <BarisPeriksa
            judul="Folder unggahan"
            hasil={d.unggahan}
            isi={(u) => `${ukuran(u.ukuran)} dalam ${u.jumlahFile} file (dihitung ${jam(u.dihitung)}, diperbarui paling sering tiap 5 menit).`}
          />
          <BarisPeriksa
            judul="Sisa ruang disk"
            hasil={d.disk}
            tingkat={(x) => (x.merah ? 'merah' : 'baik')}
            isi={(x) => `${ukuran(x.sisa)} dari ${ukuran(x.total)} (${x.persenSisa.toFixed(1).replace('.', ',')}%).${x.merah ? ' Kurang dari 10%: kosongkan disk atau jalankan pembersihan data.' : ''}`}
          />
          <BarisPeriksa
            judul="Migrasi database"
            hasil={d.migrasi}
            tingkat={(m) => (m.gagal ? 'merah' : 'baik')}
            isi={(m) => (
              <>
                {m.terakhir ? (
                  <>
                    Terakhir: <span className="font-mono text-xs">{m.terakhir}</span> ({m.diterapkan && tanggalJam(m.diterapkan)})
                  </>
                ) : (
                  'Belum ada migrasi yang diterapkan.'
                )}
                {m.gagal > 0 && ` ${m.gagal} migrasi gagal atau belum selesai.`}
              </>
            )}
          />
          <Baris judul="Proses aplikasi" tingkat="info">
            Berjalan {lama(d.proses.uptimeDetik)} · aplikasi v{d.proses.versiAplikasi} · Node {d.proses.versiNode}
          </Baris>
          <Baris judul="Backup" tingkat="info">
            Belum diatur. Lihat docs/DEPLOY-VPS.md untuk menyiapkan salinan database dan folder unggahan.
          </Baris>
        </ul>
      </section>
      <p className="mt-2 text-xs text-slate-500">Diperiksa {tanggalJam(d.waktu)} WIB.</p>
    </>
  );
}
