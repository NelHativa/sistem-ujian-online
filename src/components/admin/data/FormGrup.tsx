'use client';

import { Loader2, Pencil, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Modal } from '@/components/Modal';
import { kirimData } from '@/components/kirimData';

export type GrupForm = { id: number; nama: string };

/** Tombol "Tambah grup", atau "Ubah" bila `grup` diisi. Hanya Admin Utama yang melihat halaman ini. */
export function TombolFormGrup({ grup }: { grup?: GrupForm }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      {grup ? (
        <button className="btn-garis btn-kecil" onClick={() => setBuka(true)}>
          <Pencil className="h-3.5 w-3.5" /> Ubah
        </button>
      ) : (
        <button className="btn-primer" onClick={() => setBuka(true)}>
          <Plus className="h-4 w-4" /> Tambah grup
        </button>
      )}
      {buka && (
        <Modal label={grup ? 'Ubah grup kelas' : 'Tambah grup kelas'} onTutup={() => setBuka(false)}>
          <FormGrup grup={grup} onSelesai={() => setBuka(false)} />
        </Modal>
      )}
    </>
  );
}

function FormGrup({ grup, onSelesai }: { grup?: GrupForm; onSelesai: () => void }) {
  const router = useRouter();
  const [nama, setNama] = useState(grup?.nama ?? '');
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProses(true);
    setGalat(null);
    const pesan = await kirimData(grup ? `/api/admin/grup/${grup.id}` : '/api/admin/grup', grup ? 'PATCH' : 'POST', { nama });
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
        <label className="label" htmlFor="grup-nama">
          Nama grup kelas
        </label>
        <input id="grup-nama" className="input" required maxLength={50} placeholder="Contoh: Angkatan XI" value={nama} onChange={(e) => setNama(e.target.value)} />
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
