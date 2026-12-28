'use client';

import { CheckCircle2, Download, FileSpreadsheet, Loader2, Upload, XCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { kirimJson } from '@/components/kirimData';
import { Modal } from '@/components/Modal';
import { TeksKaya } from '@/components/TeksKaya';

type Baris = { baris: number; tipe: string; teks: string; kunci: string; bobot: string; masalah: string[]; valid: boolean };
type Pratinjau = { baris: Baris[]; valid: number };
/** Balasan route impor: pratinjau saat `simpan` kosong, ringkasan hasil saat `simpan=1`. */
type BalasanImpor = Pratinjau & { jumlah: number; dilewati: number };

/** Impor soal dari templat Excel: unggah → pratinjau pemeriksaan per baris → simpan soal yang lolos (baris bermasalah dilewati). */
export function ImporSoal({ paketId }: { paketId: number }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [berkas, setBerkas] = useState<File | null>(null);
  const [pratinjau, setPratinjau] = useState<Pratinjau | null>(null);
  const [selesai, setSelesai] = useState<{ jumlah: number; dilewati: number } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState<'periksa' | 'simpan' | null>(null);

  function tutup() {
    setBuka(false);
    setBerkas(null);
    setPratinjau(null);
    setSelesai(null);
    setGalat(null);
  }

  async function kirim(f: File, simpan: boolean) {
    const fd = new FormData();
    fd.append('berkas', f);
    if (simpan) fd.append('simpan', '1');
    setProses(simpan ? 'simpan' : 'periksa');
    setGalat(null);
    const r = await kirimJson<BalasanImpor>(`/api/guru/paket/${paketId}/impor`, 'POST', fd);
    setProses(null);
    if (!r.ok) return setGalat(r.pesan);
    if (!simpan) return setPratinjau(r.isi);
    setSelesai({ jumlah: r.isi.jumlah, dilewati: r.isi.dilewati });
    router.refresh();
  }

  const bermasalah = pratinjau ? pratinjau.baris.length - pratinjau.valid : 0;

  return (
    <>
      <button className="btn-garis" onClick={() => setBuka(true)}>
        <FileSpreadsheet className="h-4 w-4" /> Impor Excel
      </button>
      {buka && (
        <Modal label="Impor soal dari Excel" onTutup={proses ? undefined : tutup} lebar="max-w-3xl">
          <h3 className="text-lg font-bold">Impor soal dari Excel</h3>
          {selesai ? (
            <>
              <p className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {selesai.jumlah} soal ditambahkan di akhir paket.{selesai.dilewati ? ` ${selesai.dilewati} baris bermasalah dilewati.` : ''}
              </p>
              <div className="mt-5 flex justify-end">
                <button className="btn-primer" onClick={tutup}>
                  Tutup
                </button>
              </div>
            </>
          ) : (
            <>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-slate-600">
                <li>Unduh templat, lalu isi satu soal per baris di lembar &quot;Soal&quot;. Petunjuk dan contoh ada di lembar lain.</li>
                <li>Unggah berkasnya. Setiap baris diperiksa dulu sebelum ada yang disimpan.</li>
                <li>Soal yang sukses di-import akan ditambahkan di akhir paket.</li>
                <li>Gambar hanya bisa ditambahkan lewat fitur Ubah Soal di web ujian.</li>
              </ol>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <a href="/api/guru/templat-soal" className="btn-garis btn-kecil">
                  <Download className="h-4 w-4" /> Unduh templat
                </a>
                <label className={`btn-primer btn-kecil ${proses ? 'pointer-events-none opacity-60' : 'cursor-pointer'}`}>
                  <Upload className="h-4 w-4" /> {berkas ? 'Ganti berkas' : 'Pilih berkas .xlsx'}
                  <input
                    type="file"
                    accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    className="sr-only"
                    disabled={!!proses}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setBerkas(f);
                      setPratinjau(null);
                      kirim(f, false);
                    }}
                  />
                </label>
                {berkas && <span className="max-w-[240px] truncate text-sm text-slate-600">{berkas.name}</span>}
                {proses === 'periksa' && <Loader2 className="h-4 w-4 animate-spin text-slate-500" />}
              </div>
              {galat && <p className="mt-3 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{galat}</p>}
              {pratinjau && (
                <>
                  <p className="mt-4 text-sm">
                    <strong className="text-emerald-700">{pratinjau.valid} soal siap disimpan</strong>
                    {bermasalah > 0 && (
                      <>
                        {' · '}
                        <strong className="text-rose-700">{bermasalah} baris bermasalah</strong> tidak ikut disimpan. Perbaiki di Excel lalu unggah ulang bila perlu.
                      </>
                    )}
                  </p>
                  <div className="mt-2 max-h-[45dvh] overflow-auto rounded-xl border border-slate-200">
                    <table className="tabel text-sm">
                      <thead>
                        <tr>
                          <th>Baris</th>
                          <th>Tipe</th>
                          <th>Soal</th>
                          <th>Kunci</th>
                          <th>Bobot</th>
                          <th>Pemeriksaan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pratinjau.baris.map((b) => (
                          <tr key={b.baris} className={b.valid ? '' : 'bg-rose-50/60'}>
                            <td className="angka text-slate-500">{b.baris}</td>
                            <td>{b.tipe || '—'}</td>
                            <td className="max-w-[260px]">
                              {b.teks ? (
                                <TeksKaya teks={b.teks} ringkas className="line-clamp-2" />
                              ) : (
                                <em className="text-slate-400">kosong</em>
                              )}
                            </td>
                            <td>{b.kunci || '—'}</td>
                            <td className="angka">{b.bobot || '1'}</td>
                            <td>
                              {b.valid ? (
                                <span className="lencana bg-emerald-100 text-emerald-700">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Siap
                                </span>
                              ) : (
                                <ul className="space-y-0.5 text-xs text-rose-700">
                                  {b.masalah.map((m) => (
                                    <li key={m} className="flex gap-1">
                                      <XCircle className="mt-0.5 h-3 w-3 shrink-0" /> {m}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              <div className="mt-5 flex gap-2">
                <button className="btn-garis flex-1" onClick={tutup} disabled={!!proses}>
                  Batal
                </button>
                <button className="btn-primer flex-1" disabled={!berkas || !pratinjau?.valid || !!proses} onClick={() => berkas && kirim(berkas, true)}>
                  {proses === 'simpan' ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Simpan {pratinjau?.valid ?? 0} soal
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
