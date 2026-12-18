'use client';

import { Loader2, Pencil, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Modal } from '@/components/Modal';
import { TINGKAT_KELAS, type TingkatKelas } from '@/lib/dataMasterTampilan';
import { kirimData } from '@/components/kirimData';

export type KelasForm = {
  id: number;
  nama: string;
  tingkat: string;
  jurusan: string;
  nomor: number;
  grupId: number;
};

export type GrupPilihan = { id: number; nama: string };

type Isian = {
  nama: string;
  tingkat: TingkatKelas;
  jurusan: string;
  nomor: string;
  grupId: string;
};

/** Tombol "Tambah kelas", atau "Ubah" bila `kelas` diisi. Form tampil di dalam modal. */
export function TombolFormKelas({ kelas, grup }: { kelas?: KelasForm; grup: GrupPilihan[] }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      {kelas ? (
        <button className="btn-garis btn-kecil" onClick={() => setBuka(true)}>
          <Pencil className="h-3.5 w-3.5" /> Ubah
        </button>
      ) : (
        <button className="btn-primer" onClick={() => setBuka(true)} disabled={grup.length === 0}>
          <Plus className="h-4 w-4" /> Tambah kelas
        </button>
      )}
      {buka && (
        <Modal label={kelas ? 'Ubah kelas' : 'Tambah kelas'} lebar="max-w-lg" onTutup={() => setBuka(false)}>
          <FormKelas kelas={kelas} grup={grup} onSelesai={() => setBuka(false)} />
        </Modal>
      )}
    </>
  );
}

function FormKelas({ kelas, grup, onSelesai }: { kelas?: KelasForm; grup: GrupPilihan[]; onSelesai: () => void }) {
  const router = useRouter();
  const [isian, setIsian] = useState<Isian>(() => isianAwal(kelas, grup));
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  function ubah<K extends keyof Isian>(kunci: K, nilai: Isian[K]) {
    setIsian((s) => ({ ...s, [kunci]: nilai }));
  }

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProses(true);
    setGalat(null);
    const pesan = await kirimData(kelas ? `/api/admin/kelas/${kelas.id}` : '/api/admin/kelas', kelas ? 'PATCH' : 'POST', isian);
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
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="kelas-nama">
            Nama kelas
          </label>
          <input id="kelas-nama" className="input" required placeholder="Contoh: XI IPA 1" value={isian.nama} onChange={(e) => ubah('nama', e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="kelas-tingkat">
            Tingkat
          </label>
          <select
            id="kelas-tingkat"
            className="input"
            value={isian.tingkat}
            onChange={(e) => {
              const pilih = TINGKAT_KELAS.find((t) => t === e.target.value);
              if (pilih) ubah('tingkat', pilih);
            }}
          >
            {TINGKAT_KELAS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="kelas-jurusan">
            Jurusan
          </label>
          <input id="kelas-jurusan" className="input uppercase" required maxLength={20} placeholder="Contoh: IPA" value={isian.jurusan} onChange={(e) => ubah('jurusan', e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="kelas-nomor">
            Nomor kelas
          </label>
          <input id="kelas-nomor" type="number" min={1} max={99} className="input" required value={isian.nomor} onChange={(e) => ubah('nomor', e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="kelas-grup">
            Grup kelas
          </label>
          <select id="kelas-grup" className="input" required value={isian.grupId} onChange={(e) => ubah('grupId', e.target.value)}>
            {grup.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nama}
              </option>
            ))}
          </select>
        </div>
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

function isianAwal(kelas: KelasForm | undefined, grup: GrupPilihan[]): Isian {
  return {
    nama: kelas?.nama ?? '',
    tingkat: TINGKAT_KELAS.find((t) => t === kelas?.tingkat) ?? 'X',
    jurusan: kelas?.jurusan ?? '',
    nomor: String(kelas?.nomor ?? ''),
    grupId: String(kelas?.grupId ?? grup[0]?.id ?? ''),
  };
}
