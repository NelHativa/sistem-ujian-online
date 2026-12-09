'use client';

import { FileText, Loader2, Pencil, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Modal } from '@/components/Modal';
import { LABEL_STATUS_BA } from '@/lib/beritaAcara';
import { GuruPilihan, PilihPengawas } from './PilihPengawas';

const WARNA_BA: Record<string, string> = {
  BELUM: 'bg-slate-100 text-slate-600',
  DRAF: 'bg-amber-100 text-amber-800',
  FINAL: 'bg-emerald-100 text-emerald-700',
};

/** Kartu di layar Pantau admin: daftar pengawas sesi (bisa diubah) dan status berita acara. */
export function KartuPengawas({
  sesiId,
  guru,
  pengawasIds,
  statusBeritaAcara,
}: {
  sesiId: number;
  guru: GuruPilihan[];
  pengawasIds: number[];
  statusBeritaAcara: 'BELUM' | 'DRAF' | 'FINAL';
}) {
  const router = useRouter();
  const [ubah, setUbah] = useState(false);
  const [pilih, setPilih] = useState(pengawasIds);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const nama = guru.filter((g) => pengawasIds.includes(g.id)).map((g) => g.nama);
  const terkunci = statusBeritaAcara === 'FINAL';

  async function simpan() {
    setProses(true);
    setGalat(null);
    try {
      const r = await fetch(`/api/admin/sesi/${sesiId}/aksi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi: 'ATUR_PENGAWAS', pengawasIds: pilih }),
      });
      const j = await r.json();
      if (!r.ok) return setGalat(j.pesan ?? 'Gagal menyimpan.');
      setUbah(false);
      router.refresh();
    } finally {
      setProses(false);
    }
  }

  return (
    <div className="mb-4 grid gap-2 sm:grid-cols-2">
      <div className="kartu flex items-center justify-between gap-3 p-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5" /> Pengawas
          </div>
          <div className="truncate text-sm font-semibold">{nama.length ? nama.join(', ') : <span className="text-rose-700">Belum ditugaskan</span>}</div>
        </div>
        <button
          className="btn-garis btn-kecil shrink-0"
          disabled={terkunci}
          title={terkunci ? 'Berita acara sudah final, jadi pengawas tidak dapat diubah lagi.' : undefined}
          onClick={() => {
            setPilih(pengawasIds);
            setUbah(true);
          }}
        >
          <Pencil className="h-3.5 w-3.5" /> Atur
        </button>
      </div>
      <div className="kartu flex items-center justify-between gap-3 p-3">
        <div>
          <div className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <FileText className="h-3.5 w-3.5" /> Berita acara
          </div>
          <span className={`lencana mt-0.5 ${WARNA_BA[statusBeritaAcara]}`}>{LABEL_STATUS_BA[statusBeritaAcara]}</span>
        </div>
        {statusBeritaAcara !== 'BELUM' && (
          <Link href={`/admin/sesi/${sesiId}/berita-acara`} className="btn-garis btn-kecil shrink-0">
            Lihat & cetak
          </Link>
        )}
      </div>

      {ubah && (
        <Modal label="Atur pengawas" lebar="max-w-2xl" onTutup={() => !proses && setUbah(false)}>
          <h3 className="mb-3 text-lg font-bold">Atur pengawas sesi</h3>
          <PilihPengawas guru={guru} pilih={pilih} onUbah={setPilih} />
          {galat && <p className="mt-3 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{galat}</p>}
          <div className="mt-5 flex gap-2">
            <button className="btn-garis flex-1" onClick={() => setUbah(false)} disabled={proses}>
              Batal
            </button>
            <button className="btn-primer flex-1" onClick={simpan} disabled={proses}>
              {proses && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
