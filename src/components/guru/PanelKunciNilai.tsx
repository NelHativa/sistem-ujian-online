'use client';

import { Loader2, Lock, LockOpen } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Modal } from '@/components/Modal';
import { tanggalJam } from '@/lib/format';

type Riwayat = { id: number; waktu: string; kode: string; oleh: string; alasan: string | null };

/** Status dan aksi kunci nilai satu kelas (guru pengampu). Membuka kunci wajib beralasan. */
export function PanelKunciNilai({
  sesiId,
  kelasId,
  terkunci,
  alasanTolak,
  riwayat,
}: {
  sesiId: number;
  kelasId: number;
  terkunci: { sejak: string; oleh: string } | null;
  alasanTolak: string | null;
  riwayat: Riwayat[];
}) {
  const router = useRouter();
  const [modal, setModal] = useState<'KUNCI' | 'BUKA' | null>(null);
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);

  async function kirim(aksi: 'KUNCI' | 'BUKA') {
    setProses(true);
    setGalat(null);
    const r = await fetch('/api/guru/nilai/kunci', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sesiId, kelasId, aksi, alasan }),
    }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setProses(false);
    if (!r?.ok) return setGalat(j?.pesan ?? 'Gagal menyimpan. Periksa koneksi lalu coba lagi.');
    setModal(null);
    setAlasan('');
    router.refresh();
  }

  return (
    <div className="kartu mb-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-bold">
            {terkunci ? <Lock className="h-4 w-4 text-emerald-700" /> : <LockOpen className="h-4 w-4 text-slate-500" />}
            {terkunci ? 'Nilai sudah dikunci' : 'Nilai belum dikunci'}
          </h2>
          {terkunci ? (
            <p className="mt-0.5 text-sm text-slate-600">
              Sejak {tanggalJam(terkunci.sejak)} oleh {terkunci.oleh}. Nilai tidak bisa diubah sampai kunci dibuka.
            </p>
          ) : alasanTolak ? (
            <p className="mt-0.5 text-sm text-amber-800">{alasanTolak}</p>
          ) : (
            <p className="mt-0.5 text-sm text-slate-600">Semua siswa yang mengikuti ujian sudah punya Nilai Akhir. Kunci setelah koreksi benar-benar selesai.</p>
          )}
        </div>
        {terkunci ? (
          <button className="btn-garis btn-kecil" onClick={() => setModal('BUKA')}>
            <LockOpen className="h-4 w-4" /> Buka kunci
          </button>
        ) : (
          <button className="btn-primer btn-kecil" disabled={!!alasanTolak} onClick={() => setModal('KUNCI')}>
            <Lock className="h-4 w-4" /> Kunci nilai
          </button>
        )}
      </div>
      {riwayat.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-slate-600">Riwayat kunci ({riwayat.length})</summary>
          <ul className="mt-2 space-y-1 text-slate-600">
            {riwayat.map((r) => (
              <li key={r.id}>
                <span className="angka">{tanggalJam(r.waktu)}</span> · {r.kode === 'NILAI_DIKUNCI' ? 'Dikunci' : 'Dibuka'} oleh {r.oleh}
                {r.alasan ? ` — alasan: ${r.alasan}` : ''}
              </li>
            ))}
          </ul>
        </details>
      )}
      {modal && (
        <Modal label={modal === 'KUNCI' ? 'Kunci nilai' : 'Buka kunci nilai'} onTutup={proses ? undefined : () => setModal(null)}>
          <h3 className="text-lg font-bold">{modal === 'KUNCI' ? 'Kunci nilai kelas ini?' : 'Buka kunci nilai?'}</h3>
          {modal === 'KUNCI' ? (
            <p className="mt-2 text-sm text-slate-600">
              Setelah dikunci, poin esai dan Nilai Akhir tidak bisa diubah di halaman koreksi. Bila nanti perlu revisi (salah input atau sanggahan), kunci bisa dibuka
              lagi dengan alasan yang tercatat di riwayat.
            </p>
          ) : (
            <div className="mt-3">
              <label className="label" htmlFor="alasan-buka">
                Alasan membuka kunci (wajib, tercatat di riwayat)
              </label>
              <textarea
                id="alasan-buka"
                className="input min-h-[88px]"
                value={alasan}
                maxLength={300}
                onChange={(e) => setAlasan(e.target.value)}
                placeholder="mis. sanggahan siswa no. 12 atas koreksi esai nomor 7"
              />
            </div>
          )}
          {galat && <p className="mt-3 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{galat}</p>}
          <div className="mt-5 flex gap-2">
            <button className="btn-garis flex-1" onClick={() => setModal(null)} disabled={proses}>
              Batal
            </button>
            <button className="btn-primer flex-1" onClick={() => kirim(modal)} disabled={proses || (modal === 'BUKA' && alasan.trim().length < 10)}>
              {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : modal === 'KUNCI' ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
              {modal === 'KUNCI' ? ' Kunci nilai' : ' Buka kunci'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
