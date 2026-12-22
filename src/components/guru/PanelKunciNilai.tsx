'use client';

import { ChevronDown, Clock, History, Loader2, Lock, LockOpen } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { Inisial } from '@/components/Inisial';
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
  const [riwayatTerbuka, setRiwayatTerbuka] = useState(false);
  const idRiwayat = useId();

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
        <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${terkunci ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
            {terkunci ? <Lock className="h-5 w-5" /> : <LockOpen className="h-5 w-5" />}
          </span>
          <div className="min-w-0">
            <h2 className="font-bold">{terkunci ? 'Nilai sudah dikunci' : 'Nilai belum dikunci'}</h2>
            {terkunci ? (
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
                {terkunci.oleh && (
                  <span className="flex items-center gap-1.5" title="Dikunci oleh">
                    <Inisial nama={terkunci.oleh} />
                    <span className="sr-only">Dikunci oleh</span> {terkunci.oleh}
                  </span>
                )}
                <span className="angka flex items-center gap-1.5" title="Dikunci sejak">
                  <Clock className="h-4 w-4 text-slate-400" />
                  <span className="sr-only">sejak</span> {tanggalJam(terkunci.sejak)}
                </span>
              </div>
            ) : alasanTolak ? (
              <p className="mt-0.5 text-sm text-amber-800">{alasanTolak}</p>
            ) : (
              <p className="mt-0.5 text-sm text-slate-600">Semua siswa yang mengikuti ujian sudah punya Nilai Akhir. Kunci setelah koreksi benar-benar selesai.</p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {riwayat.length > 0 && (
            <button className="btn-garis btn-kecil" aria-expanded={riwayatTerbuka} aria-controls={idRiwayat} onClick={() => setRiwayatTerbuka((x) => !x)}>
              <History className="h-4 w-4" /> Riwayat <span className="lencana angka bg-navy-light px-2 text-navy">{riwayat.length}</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${riwayatTerbuka ? 'rotate-180' : ''}`} />
            </button>
          )}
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
      </div>
      {riwayat.length > 0 && (
        <div id={idRiwayat} hidden={!riwayatTerbuka} className="mt-4 border-t border-slate-100 pt-4">
          <LinimasaKunci riwayat={riwayat} />
        </div>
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

/** Riwayat kunci sebagai garis waktu, terbaru di atas: titik hijau = dikunci, titik kuning = dibuka (beserta alasannya). */
function LinimasaKunci({ riwayat }: { riwayat: Riwayat[] }) {
  return (
    <ol className="max-w-2xl text-sm" aria-label="Riwayat kunci nilai">
      {riwayat.map((r) => {
        const dikunci = r.kode === 'NILAI_DIKUNCI';
        return (
          <li key={r.id} className="group relative flex gap-3 pb-4 last:pb-0">
            <span className="absolute -bottom-0.5 left-3 top-6 w-px -translate-x-1/2 bg-slate-200 group-last:hidden" />
            <span
              className={`relative grid h-6 w-6 shrink-0 place-items-center rounded-full ${dikunci ? 'bg-emerald-600 text-white' : 'border-2 border-amber-500 bg-white text-amber-700'}`}
            >
              {dikunci ? <Lock className="h-3 w-3" /> : <LockOpen className="h-3 w-3" />}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <strong className="font-semibold">{dikunci ? 'Dikunci' : 'Dibuka'}</strong>
                {r.oleh && <span className="text-slate-600">{r.oleh}</span>}
                <time dateTime={r.waktu} className="angka text-xs text-slate-500 sm:ml-auto">
                  {tanggalJam(r.waktu)}
                </time>
              </div>
              {r.alasan && <p className="mt-0.5 break-words text-slate-600">{r.alasan}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
