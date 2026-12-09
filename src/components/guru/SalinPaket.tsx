'use client';

import { Copy, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Modal } from '@/components/Modal';
import { LABEL_JENIS_UJIAN } from '@/lib/format';

type Sumber = { id: number; judul: string; mapel: string; tingkat: string; jenisUjian: string; jumlahSoal: number; pemilik: string | null };

/** Salin paket (soal, opsi, kunci, bobot, gambar) menjadi paket baru berstatus Draf milik guru ini. */
export function SalinPaket({ sumber, opsiTingkat }: { sumber: Sumber; opsiTingkat: string[] }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [judul, setJudul] = useState(`${sumber.judul} (salinan)`);
  const [tingkat, setTingkat] = useState(opsiTingkat.includes(sumber.tingkat) ? sumber.tingkat : (opsiTingkat[0] ?? ''));
  const [jenis, setJenis] = useState(sumber.jenisUjian);
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);

  async function salin() {
    setGalat(null);
    setProses(true);
    const r = await fetch(`/api/guru/paket/${sumber.id}/salin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ judul, tingkat, jenisUjian: jenis }),
    }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (!r?.ok) {
      setProses(false);
      return setGalat(j?.pesan ?? 'Gagal menyalin paket. Periksa koneksi lalu coba lagi.');
    }
    router.push(`/guru/paket/${j.id}`);
  }

  return (
    <>
      <button className="btn-garis btn-kecil" onClick={() => setBuka(true)} aria-label={`Salin paket ${sumber.judul}`}>
        <Copy className="h-4 w-4" /> Salin
      </button>
      {buka && (
        <Modal label="Salin paket" onTutup={proses ? undefined : () => setBuka(false)}>
          <h3 className="text-lg font-bold">Salin paket soal</h3>
          <p className="mt-1 text-sm text-slate-600">
            {sumber.jumlahSoal} soal dari <strong>{sumber.judul}</strong>
            {sumber.pemilik ? ` (milik ${sumber.pemilik})` : ''} disalin lengkap dengan opsi, kunci, bobot, dan gambar ke paket baru berstatus Draf milik Anda. Paket asal
            tidak berubah.
          </p>
          {opsiTingkat.length ? (
            <div className="mt-4 space-y-3">
              <div>
                <label className="label" htmlFor={`judul-salin-${sumber.id}`}>
                  Judul paket baru
                </label>
                <input id={`judul-salin-${sumber.id}`} className="input" value={judul} maxLength={120} onChange={(e) => setJudul(e.target.value)} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Tingkat ({sumber.mapel})</label>
                  <select className="input" value={tingkat} onChange={(e) => setTingkat(e.target.value)}>
                    {opsiTingkat.map((t) => (
                      <option key={t} value={t}>
                        Kelas {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Jenis ujian</label>
                  <select className="input" value={jenis} onChange={(e) => setJenis(e.target.value)}>
                    {Object.entries(LABEL_JENIS_UJIAN).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {galat && <p className="text-sm text-rose-700">{galat}</p>}
            </div>
          ) : (
            <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Anda tidak sedang ditugaskan mengajar {sumber.mapel}, jadi paket ini tidak bisa disalin.</p>
          )}
          <div className="mt-5 flex gap-2">
            <button className="btn-garis flex-1" onClick={() => setBuka(false)} disabled={proses}>
              Batal
            </button>
            <button className="btn-primer flex-1" onClick={salin} disabled={proses || !opsiTingkat.length || !judul.trim()}>
              {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />} Salin paket
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
