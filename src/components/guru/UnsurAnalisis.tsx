'use client';

import { AlertTriangle } from 'lucide-react';
import { createContext, useContext, useState } from 'react';
import type { CatatanButir, UnsurAnalisis } from '@/lib/analisisButir';

const LABEL: Record<UnsurAnalisis, string> = { kesukaran: 'Tingkat kesukaran', dayaBeda: 'Daya beda', pengecoh: 'Pengecoh' };

const Konteks = createContext<{ tampil: Record<UnsurAnalisis, boolean>; ubah: (u: UnsurAnalisis, aktif: boolean) => void } | null>(null);

function useUnsur() {
  const k = useContext(Konteks);
  if (!k) throw new Error('Komponen ini harus berada di dalam <PengaturUnsur>.');
  return k;
}

/** Menyimpan unsur analisis butir yang ditampilkan. Awalnya ketiganya tampil. */
export function PengaturUnsur({ children }: { children: React.ReactNode }) {
  const [tampil, setTampil] = useState<Record<UnsurAnalisis, boolean>>({ kesukaran: true, dayaBeda: true, pengecoh: true });
  return <Konteks.Provider value={{ tampil, ubah: (u, aktif) => setTampil((t) => ({ ...t, [u]: aktif })) }}>{children}</Konteks.Provider>;
}

/** Kartu berisi satu sakelar per unsur. */
export function SakelarUnsur() {
  const { tampil, ubah } = useUnsur();
  return (
    <fieldset className="kartu p-4">
      <legend className="sr-only">Unsur analisis yang ditampilkan</legend>
      <div className="text-xs text-slate-500" aria-hidden="true">
        Tampilkan
      </div>
      <div className="mt-1 flex flex-wrap gap-x-5">
        {(Object.keys(LABEL) as UnsurAnalisis[]).map((u) => (
          <label key={u} className="flex min-h-[36px] cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" role="switch" className="h-4 w-4 accent-navy" checked={tampil[u]} onChange={(e) => ubah(u, e.target.checked)} />
            {LABEL[u]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Isi yang hanya tampil selama sakelar unsurnya menyala. */
export function Unsur({ nama, children }: { nama: UnsurAnalisis; children: React.ReactNode }) {
  return useUnsur().tampil[nama] ? <>{children}</> : null;
}

/** Catatan satu butir; catatan milik unsur yang dimatikan ikut disembunyikan. */
export function DaftarCatatan({ catatan }: { catatan: CatatanButir[] }) {
  const { tampil } = useUnsur();
  const terlihat = catatan.filter((c) => !c.unsur || tampil[c.unsur]);
  if (!terlihat.length) return null;
  return (
    <ul className="mt-3 space-y-1 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
      {terlihat.map((c) => (
        <li key={c.teks} className="flex gap-1.5">
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {c.teks}
        </li>
      ))}
    </ul>
  );
}
