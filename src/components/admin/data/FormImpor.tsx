'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { GalatBaris, JenisImpor } from '@/lib/imporDataMaster';

type Mode = 'pratinjau' | 'simpan';

type ContohBaris = { baris: number; nilai: string[] };

type Laporan = { jumlahBaris: number; jumlahValid: number; galat: GalatBaris[]; contoh: ContohBaris[] };

/** Respons API impor: laporan saat pratinjau (atau simpan yang ditolak), `jumlah` saat berhasil disimpan. */
type Respons = Partial<Laporan> & { ok?: boolean; jumlah?: number; pesan?: string };

const NAMA_JENIS: Record<JenisImpor, string> = { siswa: 'siswa', guru: 'guru' };

/** Impor Excel: pilih berkas, pratinjau (ringkasan, galat per baris, contoh), lalu simpan hanya bila tidak ada galat. */
export function FormImpor({ jenis, kolom }: { jenis: JenisImpor; kolom: string[] }) {
  const [berkas, setBerkas] = useState<File | null>(null);
  const [laporan, setLaporan] = useState<Laporan | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [proses, setProses] = useState<Mode | null>(null);
  const [tersimpan, setTersimpan] = useState<number | null>(null);

  function pilihBerkas(berkasBaru: File | null) {
    setBerkas(berkasBaru);
    setLaporan(null);
    setPesan(null);
    setTersimpan(null);
  }

  async function kirim(mode: Mode) {
    if (!berkas) return;
    setProses(mode);
    setPesan(null);
    const isi = new FormData();
    isi.append('berkas', berkas);
    isi.append('jenis', jenis);
    isi.append('mode', mode);
    try {
      const r = await fetch('/api/admin/impor', { method: 'POST', body: isi });
      const j: Respons = await r.json().catch(() => ({}));
      setLaporan(laporanDari(j));
      if (!r.ok) setPesan(j.pesan ?? 'Permintaan gagal. Coba lagi.');
      else if (mode === 'simpan') setTersimpan(j.jumlah ?? 0);
    } catch {
      setPesan('Tidak dapat terhubung ke server. Periksa koneksi, lalu coba lagi.');
    } finally {
      setProses(null);
    }
  }

  if (tersimpan !== null) {
    return (
      <div className="kartu space-y-3 p-5">
        <p className="font-semibold text-emerald-700">
          Berhasil menyimpan {tersimpan} data {NAMA_JENIS[jenis]}.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/data?tab=${jenis}`} className="btn-primer">
            Kembali ke Data master
          </Link>
          <button type="button" className="btn-garis" onClick={() => pilihBerkas(null)}>
            Impor berkas lain
          </button>
        </div>
      </div>
    );
  }

  const bisaSimpan = laporan !== null && laporan.galat.length === 0 && laporan.jumlahValid > 0 && proses === null;

  return (
    <div className="kartu space-y-4 p-5">
      <div>
        <label className="label" htmlFor="berkas-impor">
          Berkas Excel (.xlsx dari templat)
        </label>
        <input id="berkas-impor" type="file" accept=".xlsx" className="input" disabled={proses !== null} onChange={(e) => pilihBerkas(e.target.files?.[0] ?? null)} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-garis" onClick={() => kirim('pratinjau')} disabled={!berkas || proses !== null}>
          {proses === 'pratinjau' && <Loader2 className="h-4 w-4 animate-spin" />} Pratinjau
        </button>
        <button type="button" className="btn-primer" onClick={() => kirim('simpan')} disabled={!bisaSimpan}>
          {proses === 'simpan' && <Loader2 className="h-4 w-4 animate-spin" />} Simpan{laporan && laporan.jumlahValid > 0 ? ` ${laporan.jumlahValid} data` : ''}
        </button>
        {proses === 'simpan' && <span className="text-sm text-slate-600">Sedang menyimpan…</span>}
        {proses === 'pratinjau' && <span className="text-sm text-slate-600">Sedang memeriksa…</span>}
      </div>

      {pesan && (
        <p role="alert" className="text-sm font-medium text-rose-700">
          {pesan}
        </p>
      )}

      {laporan && <RingkasanLaporan laporan={laporan} kolom={kolom} />}
    </div>
  );
}

function RingkasanLaporan({ laporan, kolom }: { laporan: Laporan; kolom: string[] }) {
  if (laporan.jumlahBaris === 0) return <p className="text-sm text-slate-600">Berkas tidak berisi baris data.</p>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-700">
        <span className="font-semibold">{laporan.jumlahBaris} baris data:</span> {laporan.jumlahValid} siap disimpan, {laporan.galat.length} bergalat.
        {laporan.galat.length > 0 && ' Perbaiki baris yang bergalat, lalu unggah ulang berkasnya. Tidak ada data yang disimpan selama masih ada galat.'}
      </p>

      {laporan.galat.length > 0 && (
        <div className="overflow-x-auto">
          <table className="tabel">
            <thead>
              <tr>
                <th>Baris di Excel</th>
                <th>Galat</th>
              </tr>
            </thead>
            <tbody>
              {laporan.galat.map((g) => (
                <tr key={`${g.baris}-${g.pesan}`}>
                  <td className="angka">{g.baris}</td>
                  <td>{g.pesan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {laporan.contoh.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-700">Contoh data (maks. 10 baris valid pertama)</p>
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Baris</th>
                  {kolom.map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {laporan.contoh.map((c) => (
                  <tr key={c.baris}>
                    <td className="angka">{c.baris}</td>
                    {c.nilai.map((n, i) => (
                      <td key={kolom[i] ?? i}>{n}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function laporanDari(j: Respons): Laporan | null {
  if (j.jumlahBaris === undefined || j.jumlahValid === undefined || !j.galat || !j.contoh) return null;
  return { jumlahBaris: j.jumlahBaris, jumlahValid: j.jumlahValid, galat: j.galat, contoh: j.contoh };
}
