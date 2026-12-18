'use client';

import { Archive, FileX2, Loader2, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/Modal';
import { kirimJson } from '@/components/kirimData';
import { ukuranBerkas } from '@/lib/format';
import type { HasilSesi } from '@/lib/pembersihan';
import { RETENSI_LOG_HARI, UMUR_PEMBERSIHAN_HARI, type AksiSesi } from '@/lib/retensi';

// P3-08: kotak centang per sesi di daftar jadwal dan bilah aksi pembersihan per sesi. Server memeriksa ulang setiap syarat dan cakupan grup admin.

/** Sama dengan MAKS_SESI_PER_AKSI di pembersihan.ts (modul server, tidak diimpor ke klien). */
const POTONGAN = 100;

type Pilihan = { terpilih: ReadonlySet<number>; atur: (ids: readonly number[], pilih: boolean) => void };
const KonteksPilihan = createContext<Pilihan | null>(null);

function usePilihan() {
  const k = useContext(KonteksPilihan);
  if (!k) throw new Error('Komponen pilih sesi harus berada di dalam <PilihanSesi>.');
  return k;
}

const AKSI: Record<AksiSesi, { label: string; ikon: typeof Trash2; syarat: string }> = {
  FOTO_HITUNGAN: { label: 'Hapus foto hitungan', ikon: FileX2, syarat: `semua kelasnya sudah dikunci nilainya sedikitnya ${UMUR_PEMBERSIHAN_HARI} hari dan tidak ada susulan yang belum ditutup` },
  LOG_SISWA: { label: 'Hapus log', ikon: Archive, syarat: `nilai kelasnya sudah dikunci sedikitnya ${RETENSI_LOG_HARI} hari (riwayat nilai dan kunci nilai tetap disimpan)` },
  HAPUS_SESI: { label: 'Hapus sesi', ikon: Trash2, syarat: 'belum ada siswa yang masuk' },
};

/** Pembungkus daftar jadwal: menyimpan sesi yang dicentang dan menampilkan bilah aksinya di atas daftar. */
export function PilihanSesi({ ids, children }: { ids: number[]; children: React.ReactNode }) {
  const [terpilih, setTerpilih] = useState<ReadonlySet<number>>(new Set());
  const atur = (daftar: readonly number[], pilih: boolean) =>
    setTerpilih((lama) => {
      const baru = new Set(lama);
      for (const id of daftar) (pilih ? baru.add(id) : baru.delete(id));
      return baru;
    });
  // Sesi yang sudah tidak ada di daftar (mis. baru dihapus) dibuang dari pilihan.
  const kunciIds = ids.join(',');
  useEffect(() => {
    setTerpilih((lama) => new Set([...lama].filter((id) => ids.includes(id))));
  }, [kunciIds]);
  return (
    <KonteksPilihan.Provider value={{ terpilih, atur }}>
      {ids.length > 0 && <BilahAksi semua={ids} />}
      {children}
    </KonteksPilihan.Provider>
  );
}

/** Kotak centang satu sesi. */
export function CentangSesi({ id, label }: { id: number; label: string }) {
  const { terpilih, atur } = usePilihan();
  return <input type="checkbox" className="h-4 w-4" aria-label={`Pilih sesi ${label}`} checked={terpilih.has(id)} onChange={(e) => atur([id], e.target.checked)} />;
}

/** Kotak centang "pilih semua" untuk sekelompok sesi (satu tanggal, atau semua). */
export function CentangKelompok({ ids, label }: { ids: number[]; label: string }) {
  const { terpilih, atur } = usePilihan();
  const ref = useRef<HTMLInputElement>(null);
  const jumlah = ids.filter((id) => terpilih.has(id)).length;
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = jumlah > 0 && jumlah < ids.length;
  }, [jumlah, ids.length]);
  return <input ref={ref} type="checkbox" className="h-4 w-4" aria-label={label} checked={ids.length > 0 && jumlah === ids.length} onChange={(e) => atur(ids, e.target.checked)} />;
}

function BilahAksi({ semua }: { semua: number[] }) {
  const router = useRouter();
  const { terpilih, atur } = usePilihan();
  const [aksi, setAksi] = useState<AksiSesi | null>(null);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [hasil, setHasil] = useState<HasilSesi[] | null>(null);
  const ids = semua.filter((id) => terpilih.has(id));

  async function jalankan(a: AksiSesi) {
    setProses(true);
    setGalat(null);
    // Server menolak lebih dari MAKS_SESI_PER_AKSI sesi sekali kirim, jadi daftar dipotong dan hasilnya digabung.
    const hasilGabung: HasilSesi[] = [];
    for (let i = 0; i < ids.length; i += POTONGAN) {
      const r = await kirimJson<{ hasil: HasilSesi[] }>('/api/admin/pembersihan', 'POST', { aksi: a, sesiIds: ids.slice(i, i + POTONGAN) });
      if (!r.ok) {
        setProses(false);
        // Potongan sebelumnya sudah diproses; tampilkan hasilnya agar tidak hilang dari pandangan admin.
        if (hasilGabung.length) {
          setHasil(hasilGabung);
          atur(hasilGabung.filter((h) => h.dihapus).map((h) => h.sesiId), false);
          router.refresh();
        }
        return setGalat(`${r.hilang ? `${r.pesan} Sebagian sesi mungkin sudah diproses; muat ulang halaman untuk melihat keadaan terbaru.` : r.pesan}${hasilGabung.length ? ` Berhenti setelah ${hasilGabung.length} sesi.` : ''}`);
      }
      hasilGabung.push(...r.isi.hasil);
    }
    setProses(false);
    setHasil(hasilGabung);
    atur(hasilGabung.filter((h) => h.dihapus).map((h) => h.sesiId), false);
    router.refresh();
  }

  const tutup = () => {
    if (proses) return;
    setAksi(null);
    setHasil(null);
    setGalat(null);
  };

  return (
    <div className="kartu sticky top-2 z-10 mb-4 flex flex-wrap items-center gap-2 p-3">
      <label className="flex items-center gap-2 text-sm font-medium">
        <CentangKelompok ids={semua} label="Pilih semua sesi" /> Pilih semua
      </label>
      <span role="status" aria-live="polite" className="text-sm text-slate-500">{ids.length} sesi dipilih</span>
      <div className="ml-auto flex flex-wrap gap-2">
        {(Object.keys(AKSI) as AksiSesi[]).map((a) => {
          const { label, ikon: Ikon } = AKSI[a];
          return (
            <button key={a} className="btn-garis btn-kecil text-rose-700" disabled={!ids.length} onClick={() => setAksi(a)}>
              <Ikon className="h-3.5 w-3.5" /> {label}
            </button>
          );
        })}
      </div>
      {aksi && (
        <Modal label={AKSI[aksi].label} onTutup={tutup} lebar="max-w-lg">
          {!hasil ? (
            <>
              <h3 className="text-lg font-bold">
                {AKSI[aksi].label} untuk {ids.length} sesi?
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Hanya sesi yang {AKSI[aksi].syarat} yang diproses; sesi lain dilewati beserta alasannya. Tindakan ini dicatat di log dan tidak dapat dibatalkan.
              </p>
              {galat && <p role="status" aria-live="polite" className="mt-3 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{galat}</p>}
              <div className="mt-5 flex gap-2">
                <button className="btn-garis flex-1" onClick={tutup} disabled={proses}>
                  Batal
                </button>
                <button className="btn-bahaya flex-1" onClick={() => void jalankan(aksi)} disabled={proses || !ids.length}>
                  {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Ya, jalankan
                </button>
              </div>
            </>
          ) : (
            <>
              <h3 className="text-lg font-bold">Hasil: {AKSI[aksi].label.toLowerCase()}</h3>
              {galat && <p role="status" aria-live="polite" className="mt-3 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{galat}</p>}
              <ul className="mt-3 max-h-80 divide-y divide-slate-100 overflow-y-auto text-sm">
                {hasil.map((h) => (
                  <li key={h.sesiId} className="py-2">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-semibold">{h.judul}</span>
                      <span className={`lencana ${h.dihapus ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{h.dihapus ? 'Diproses' : 'Dilewati'}</span>
                      {h.jumlah != null && (
                        <span className="angka text-slate-600">
                          {h.jumlah} {aksi === 'LOG_SISWA' ? 'log' : 'file'}
                          {h.ukuran ? ` (${ukuranBerkas(h.ukuran)})` : ''}
                        </span>
                      )}
                    </div>
                    {h.keterangan && <div className="text-xs text-slate-500">{h.keterangan}</div>}
                  </li>
                ))}
              </ul>
              <button className="btn-garis mt-4 w-full" onClick={tutup}>
                <X className="h-4 w-4" /> Tutup
              </button>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
