'use client';

import { Loader2, Pencil, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Modal } from '@/components/Modal';
import { kirimData } from '@/components/kirimData';

export type MapelForm = { id: number; nama: string };

/** Tombol "Tambah mapel", atau "Ubah" bila `mapel` diisi. Hanya Admin Utama yang melihat tombol ini. */
export function TombolFormMapel({ mapel }: { mapel?: MapelForm }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      {mapel ? (
        <button className="btn-garis btn-kecil" onClick={() => setBuka(true)}>
          <Pencil className="h-3.5 w-3.5" /> Ubah
        </button>
      ) : (
        <button className="btn-primer" onClick={() => setBuka(true)}>
          <Plus className="h-4 w-4" /> Tambah mapel
        </button>
      )}
      {buka && (
        <Modal label={mapel ? 'Ubah mata pelajaran' : 'Tambah mata pelajaran'} onTutup={() => setBuka(false)}>
          <FormMapel mapel={mapel} onSelesai={() => setBuka(false)} />
        </Modal>
      )}
    </>
  );
}

function FormMapel({ mapel, onSelesai }: { mapel?: MapelForm; onSelesai: () => void }) {
  const router = useRouter();
  const [nama, setNama] = useState(mapel?.nama ?? '');
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProses(true);
    setGalat(null);
    const pesan = await kirimData(mapel ? `/api/admin/mapel/${mapel.id}` : '/api/admin/mapel', mapel ? 'PATCH' : 'POST', { nama });
    setProses(false);
    if (pesan) {
      setGalat(pesan);
      return;
    }
    onSelesai();
    router.refresh();
  }

  return (
    <form onSubmit={simpan} className="space-y-4">
      <div>
        <label className="label" htmlFor="mapel-nama">
          Nama mata pelajaran
        </label>
        <input id="mapel-nama" className="input" required maxLength={60} placeholder="Contoh: Matematika" value={nama} onChange={(e) => setNama(e.target.value)} />
      </div>
      {galat && (
        <p role="alert" className="text-sm font-medium text-rose-700">
          {galat}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-garis" onClick={onSelesai} disabled={proses}>
          Batal
        </button>
        <button type="submit" className="btn-primer" disabled={proses}>
          {proses && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
        </button>
      </div>
    </form>
  );
}
