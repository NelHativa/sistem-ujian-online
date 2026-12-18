'use client';

import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { kirimJson } from '@/components/kirimData';
import { MAKS_ID_PASSWORD } from '@/lib/dataMasterTampilan';

// Raka #9: password siswa tidak ada di HTML maupun props awal halaman. Hanya setelah toggle dinyalakan, klien mengambilnya dari
// GET /api/admin/siswa/password. Keadaan toggle hanya di memori: buka ulang atau ganti halaman kembali tersembunyi.

type Sandi = Record<number, string | null>;
type Konteks = { tampil: boolean; sandi: Sandi; memuat: boolean; galat: string | null; ganti: () => void };

const KonteksPasswordSiswa = createContext<Konteks>({ tampil: false, sandi: {}, memuat: false, galat: null, ganti: () => {} });

const TITIK = '••••••••';

/** Dikirim setelah password seorang siswa direset, supaya password lama yang masih tampil di tabel disembunyikan lagi. */
export const PERISTIWA_PASSWORD_SISWA_BERUBAH = 'password-siswa-berubah';

/** Pembungkus tabel siswa. `ids` adalah id siswa yang tampil di halaman ini (bukan rahasia). */
export function PembungkusPasswordSiswa({ ids, children }: { ids: number[]; children: ReactNode }) {
  const [tampil, setTampil] = useState(false);
  const [sandi, setSandi] = useState<Sandi>({});
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  // Nomor urut permintaan: dinaikkan saat disembunyikan atau daftar berubah, supaya balasan yang terlambat diabaikan.
  const urut = useRef(0);
  const kunciIds = ids.join(',');

  const sembunyikan = useCallback(() => {
    urut.current++;
    setTampil(false);
    setSandi({});
    setMemuat(false);
  }, []);

  // Daftar siswa berubah (halaman lain, filter, router.refresh dengan siswa baru): password yang sudah diambil tidak lagi mencakup semua baris.
  useEffect(() => sembunyikan, [kunciIds, sembunyikan]);

  useEffect(() => {
    window.addEventListener(PERISTIWA_PASSWORD_SISWA_BERUBAH, sembunyikan);
    return () => window.removeEventListener(PERISTIWA_PASSWORD_SISWA_BERUBAH, sembunyikan);
  }, [sembunyikan]);

  const ganti = useCallback(async () => {
    if (tampil) return sembunyikan();
    const nomor = ++urut.current;
    setMemuat(true);
    setGalat(null);
    const daftar = kunciIds === '' ? [] : kunciIds.split(',');
    const hasil: Sandi = {};
    for (let i = 0; i < daftar.length; i += MAKS_ID_PASSWORD) {
      const r = await kirimJson<{ password: Sandi }>(`/api/admin/siswa/password?ids=${daftar.slice(i, i + MAKS_ID_PASSWORD).join(',')}`, 'GET');
      if (nomor !== urut.current) return;
      if (!r.ok) {
        setGalat(r.pesan);
        setMemuat(false);
        return;
      }
      Object.assign(hasil, r.isi.password);
    }
    setSandi(hasil);
    setTampil(true);
    setMemuat(false);
  }, [tampil, kunciIds, sembunyikan]);

  return <KonteksPasswordSiswa.Provider value={{ tampil, sandi, memuat, galat, ganti }}>{children}</KonteksPasswordSiswa.Provider>;
}

/** Satu tombol untuk seluruh siswa di tabel. */
export function TombolTampilPassword() {
  const { tampil, memuat, galat, ganti } = useContext(KonteksPasswordSiswa);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" className="btn-garis" aria-pressed={tampil} onClick={ganti} disabled={memuat}>
        {memuat ? <Loader2 className="h-4 w-4 animate-spin" /> : tampil ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        {tampil ? 'Sembunyikan password' : 'Tampilkan password'}
      </button>
      {galat && (
        <span role="alert" className="max-w-xs text-xs font-medium text-rose-700">
          {galat}
        </span>
      )}
    </span>
  );
}

/** Sel password satu siswa. `tercatat` hanya menandai ada tidaknya password terbaca, bukan isinya. */
export function SelPasswordSiswa({ id, tercatat }: { id: number; tercatat: boolean }) {
  const { tampil, sandi } = useContext(KonteksPasswordSiswa);
  if (!tercatat) return <span className="text-slate-400">belum tercatat</span>;
  if (!tampil) return <span aria-label="Password disembunyikan">{TITIK}</span>;
  // Id yang belum diambil tidak pernah ditulis "belum tercatat": hanya null dari server yang berarti itu.
  if (!(id in sandi)) return <span aria-label="Password belum diambil">{TITIK}</span>;
  return <>{sandi[id] ?? <span className="text-slate-400">belum tercatat</span>}</>;
}
