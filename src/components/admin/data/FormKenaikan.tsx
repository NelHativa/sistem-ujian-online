'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { kirimJson } from '@/components/kirimData';
import { DAFTAR_STATUS_KENAIKAN, LABEL_KENAIKAN, type StatusKenaikan } from '@/lib/kenaikanKelas';
import type { LaporanKenaikan } from '@/lib/terapkanKenaikan';

const URL_API = '/api/admin/kenaikan';

/** Unggah templat kenaikan kelas: pratinjau, centang konfirmasi, lalu terapkan. Tombol terapkan mati selama ada galat. */
export function FormKenaikan() {
  const [berkas, setBerkas] = useState<File | null>(null);
  const [laporan, setLaporan] = useState<LaporanKenaikan | null>(null);
  const [sudahEkspor, setSudahEkspor] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [proses, setProses] = useState<'pratinjau' | 'simpan' | null>(null);
  const [hasil, setHasil] = useState<{ jumlah: number; perStatus: Record<StatusKenaikan, number> } | null>(null);
  const kolomBerkas = useRef<HTMLInputElement>(null);

  function pilihBerkas(baru: File | null) {
    setBerkas(baru);
    setLaporan(null);
    setSudahEkspor(false);
    setPesan(null);
  }

  function isiForm(berkasDipilih: File, simpan: boolean) {
    const form = new FormData();
    form.append('berkas', berkasDipilih);
    if (simpan) form.append('simpan', '1');
    return form;
  }

  async function pratinjau() {
    if (!berkas) return;
    setProses('pratinjau');
    setPesan(null);
    const r = await kirimJson<LaporanKenaikan>(URL_API, 'POST', isiForm(berkas, false));
    setProses(null);
    setLaporan(r.ok ? r.isi : null);
    if (!r.ok) setPesan(r.pesan);
  }

  async function terapkan() {
    if (!berkas) return;
    setProses('simpan');
    setPesan(null);
    const r = await kirimJson<{ jumlah: number; perStatus: Record<StatusKenaikan, number> }>(URL_API, 'POST', isiForm(berkas, true));
    setProses(null);
    if (r.ok) {
      setHasil(r.isi);
      pilihBerkas(null);
      if (kolomBerkas.current) kolomBerkas.current.value = '';
      return;
    }
    // Laporan lama tidak berlaku lagi: datanya berubah, atau perubahannya mungkin sudah tersimpan.
    setLaporan(null);
    setSudahEkspor(false);
    setPesan(r.hilang ? `${r.pesan} Perubahan mungkin sudah tersimpan. Tekan Pratinjau lagi: bila sudah tersimpan, siswa yang berubah akan ditandai bergalat.` : `${r.pesan} Tekan Pratinjau lagi untuk melihat rinciannya.`);
  }

  const bisaTerapkan = laporan !== null && laporan.galat.length === 0 && laporan.jumlahValid > 0 && sudahEkspor && proses === null;

  return (
    <div className="space-y-4">
      {hasil && (
        <div role="status" className="space-y-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
          <p className="font-semibold">Berhasil diterapkan untuk {hasil.jumlah} siswa.</p>
          <RingkasanStatus perStatus={hasil.perStatus} />
          <p>
            Penugasan guru tidak ikut berubah. Tinjau kelas yang diajar setiap guru di{' '}
            <Link href="/admin/data?tab=guru" className="font-semibold underline">
              tab Guru
            </Link>
            .
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[16rem] flex-1">
          <label className="label" htmlFor="berkas-kenaikan">
            Berkas Excel (.xlsx dari templat)
          </label>
          <input
            id="berkas-kenaikan"
            ref={kolomBerkas}
            type="file"
            accept=".xlsx"
            className="input"
            disabled={proses !== null}
            onChange={(e) => {
              setHasil(null);
              pilihBerkas(e.target.files?.[0] ?? null);
            }}
          />
        </div>
        <button type="button" className="btn-garis" onClick={pratinjau} disabled={!berkas || proses !== null}>
          {proses === 'pratinjau' && <Loader2 className="h-4 w-4 animate-spin" />} Pratinjau
        </button>
      </div>
      {pesan && (
        <p role="alert" className="text-sm font-medium text-rose-700">
          {pesan}
        </p>
      )}
      {laporan && (
        <>
          <IsiPratinjau laporan={laporan} />
          {laporan.galat.length === 0 && laporan.jumlahValid > 0 && (
            <div className="space-y-3 border-t border-slate-200 pt-4">
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={sudahEkspor} disabled={proses !== null} onChange={(e) => setSudahEkspor(e.target.checked)} />
                Saya sudah mengekspor nilai
              </label>
              <button type="button" className="btn-primer" onClick={terapkan} disabled={!bisaTerapkan}>
                {proses === 'simpan' && <Loader2 className="h-4 w-4 animate-spin" />} Terapkan untuk {laporan.jumlahValid} siswa
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function RingkasanStatus({ perStatus }: { perStatus: Record<StatusKenaikan, number> }) {
  return <p>{DAFTAR_STATUS_KENAIKAN.map((s) => `${LABEL_KENAIKAN[s]}: ${perStatus[s]}`).join(' · ')}</p>;
}

function IsiPratinjau({ laporan }: { laporan: LaporanKenaikan }) {
  const { galat, ringkasan, tidakAda } = laporan;
  return (
    <div className="space-y-4 text-sm">
      <div className="text-slate-700">
        <p>
          <span className="font-semibold">{laporan.jumlahBaris} siswa di berkas:</span> {laporan.jumlahValid} siap, {galat.length} bergalat.
        </p>
        <RingkasanStatus perStatus={ringkasan.perStatus} />
      </div>

      {galat.length > 0 && (
        <div>
          <p className="mb-2 font-semibold text-rose-700">Perbaiki baris berikut, lalu unggah ulang. Tidak ada data yang diubah selama masih ada galat.</p>
          <div className="max-h-80 overflow-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Baris di Excel</th>
                  <th>Galat</th>
                </tr>
              </thead>
              <tbody>
                {galat.map((g) => (
                  <tr key={g.baris}>
                    <td className="angka">{g.baris}</td>
                    <td>{g.pesan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {ringkasan.perpindahan.length > 0 && (
        <div>
          <p className="mb-2 font-semibold">Perpindahan per kelas</p>
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Kelas lama</th>
                  <th>Menjadi</th>
                  <th>Jumlah siswa</th>
                </tr>
              </thead>
              <tbody>
                {ringkasan.perpindahan.map((p) => (
                  <tr key={`${p.dari}|${p.ke}`}>
                    <td>{p.dari}</td>
                    <td>{p.dari === p.ke ? `${p.ke} (tetap)` : p.ke}</td>
                    <td className="angka">{p.jumlah}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tidakAda.length > 0 && (
        <details className="rounded-lg bg-amber-50 p-3 text-amber-900">
          <summary className="cursor-pointer font-semibold">{tidakAda.length} siswa aktif tidak ada di berkas dan tidak akan diubah</summary>
          <ul className="mt-2 max-h-60 space-y-0.5 overflow-auto">
            {tidakAda.map((s) => (
              <li key={s.nis}>
                {s.kelas} · {s.nama} · <span className="font-mono">{s.nis}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
