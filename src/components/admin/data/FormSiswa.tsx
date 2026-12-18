'use client';

import type { StatusSiswa } from '@prisma/client';
import { Loader2, Pencil, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Modal } from '@/components/Modal';
import { DAFTAR_STATUS_SISWA, esStatusSiswa, LABEL_STATUS_SISWA, tanggalIso } from '@/lib/dataMasterTampilan';
import { kirimData } from '@/components/kirimData';

export type SiswaForm = {
  id: number;
  nis: string;
  nisn: string | null;
  nama: string;
  tglLahir: string;
  jk: string;
  noUrut: number;
  kelasId: number;
  status: StatusSiswa;
};

export type KelasPilihan = { id: number; nama: string };

type Isian = {
  nis: string;
  nisn: string;
  nama: string;
  kelasId: string;
  noUrut: string;
  jk: 'L' | 'P';
  tglLahir: string;
  status: StatusSiswa;
};

/** Tombol "Tambah siswa", atau "Ubah" bila `siswa` diisi. Form tampil di dalam modal. */
export function TombolFormSiswa({ siswa, kelas }: { siswa?: SiswaForm; kelas: KelasPilihan[] }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      {siswa ? (
        <button className="btn-garis btn-kecil" onClick={() => setBuka(true)}>
          <Pencil className="h-3.5 w-3.5" /> Ubah
        </button>
      ) : (
        <button className="btn-primer" onClick={() => setBuka(true)} disabled={kelas.length === 0}>
          <Plus className="h-4 w-4" /> Tambah siswa
        </button>
      )}
      {buka && (
        <Modal label={siswa ? 'Ubah siswa' : 'Tambah siswa'} lebar="max-w-lg" onTutup={() => setBuka(false)}>
          <FormSiswa siswa={siswa} kelas={kelas} onSelesai={() => setBuka(false)} />
        </Modal>
      )}
    </>
  );
}

function FormSiswa({ siswa, kelas, onSelesai }: { siswa?: SiswaForm; kelas: KelasPilihan[]; onSelesai: () => void }) {
  const router = useRouter();
  const [isian, setIsian] = useState<Isian>(() => isianAwal(siswa, kelas));
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  function ubah<K extends keyof Isian>(kunci: K, nilai: Isian[K]) {
    setIsian((s) => ({ ...s, [kunci]: nilai }));
  }

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProses(true);
    setGalat(null);
    const pesan = await kirimData(siswa ? `/api/admin/siswa/${siswa.id}` : '/api/admin/siswa', siswa ? 'PATCH' : 'POST', isian);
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
        <div>
          <label className="label" htmlFor="siswa-nis">
            NIS
          </label>
          <input id="siswa-nis" className="input font-mono" required value={isian.nis} onChange={(e) => ubah('nis', e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="siswa-nisn">
            NISN (opsional)
          </label>
          <input id="siswa-nisn" className="input font-mono" inputMode="numeric" maxLength={10} placeholder="10 digit" value={isian.nisn} onChange={(e) => ubah('nisn', e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="siswa-nama">
            Nama lengkap
          </label>
          <input id="siswa-nama" className="input" required value={isian.nama} onChange={(e) => ubah('nama', e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="siswa-kelas">
            Kelas
          </label>
          <select id="siswa-kelas" className="input" required value={isian.kelasId} onChange={(e) => ubah('kelasId', e.target.value)}>
            {kelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="siswa-urut">
            No. urut
          </label>
          <input id="siswa-urut" type="number" min={1} max={999} className="input" required value={isian.noUrut} onChange={(e) => ubah('noUrut', e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="siswa-jk">
            Jenis kelamin
          </label>
          <select id="siswa-jk" className="input" value={isian.jk} onChange={(e) => ubah('jk', e.target.value === 'P' ? 'P' : 'L')}>
            <option value="L">Laki-laki (L)</option>
            <option value="P">Perempuan (P)</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="siswa-lahir">
            Tanggal lahir
          </label>
          <input id="siswa-lahir" type="date" className="input" required value={isian.tglLahir} onChange={(e) => ubah('tglLahir', e.target.value)} />
        </div>
        {siswa && (
          <div>
            <label className="label" htmlFor="siswa-status">
              Status
            </label>
            <select
              id="siswa-status"
              className="input"
              value={isian.status}
              onChange={(e) => {
                const pilih = e.target.value;
                if (esStatusSiswa(pilih)) ubah('status', pilih);
              }}
            >
              {DAFTAR_STATUS_SISWA.map((s) => (
                <option key={s} value={s}>
                  {LABEL_STATUS_SISWA[s]}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      <p className="text-xs text-slate-500">
        {siswa ? 'Mengubah tanggal lahir tidak mengubah password. Untuk mengembalikan password, pakai tombol Reset password.' : 'Password awal siswa adalah tanggal lahirnya (YYYYMMDD).'}
      </p>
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

function isianAwal(siswa: SiswaForm | undefined, kelas: KelasPilihan[]): Isian {
  return {
    nis: siswa?.nis ?? '',
    nisn: siswa?.nisn ?? '',
    nama: siswa?.nama ?? '',
    kelasId: String(siswa?.kelasId ?? kelas[0]?.id ?? ''),
    noUrut: String(siswa?.noUrut ?? ''),
    jk: siswa?.jk === 'P' ? 'P' : 'L',
    tglLahir: siswa ? tanggalIso(siswa.tglLahir) : '',
    status: siswa?.status ?? 'AKTIF',
  };
}
