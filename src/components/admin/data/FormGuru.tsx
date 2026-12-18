'use client';

import { Loader2, Pencil, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Modal } from '@/components/Modal';
import { JENIS_NOMOR_GURU, TAHUN_LAHIR_GURU, tanggalIso, type JenisNomorGuru } from '@/lib/dataMasterTampilan';
import { kirimData } from '@/components/kirimData';

export type GuruForm = {
  id: number;
  nomorInduk: string;
  jenisNomor: string;
  nama: string;
  tglLahir: string;
  aktif: boolean;
};

type Isian = {
  nomorInduk: string;
  jenisNomor: JenisNomorGuru;
  nama: string;
  tglLahir: string;
  aktif: boolean;
};

/** Tombol "Tambah guru", atau "Ubah" bila `guru` diisi. Form tampil di dalam modal. Hanya Admin Utama yang melihat tombol ini. */
export function TombolFormGuru({ guru }: { guru?: GuruForm }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      {guru ? (
        <button className="btn-garis btn-kecil" onClick={() => setBuka(true)}>
          <Pencil className="h-3.5 w-3.5" /> Ubah
        </button>
      ) : (
        <button className="btn-primer" onClick={() => setBuka(true)}>
          <Plus className="h-4 w-4" /> Tambah guru
        </button>
      )}
      {buka && (
        <Modal label={guru ? 'Ubah guru' : 'Tambah guru'} lebar="max-w-lg" onTutup={() => setBuka(false)}>
          <FormGuru guru={guru} onSelesai={() => setBuka(false)} />
        </Modal>
      )}
    </>
  );
}

function FormGuru({ guru, onSelesai }: { guru?: GuruForm; onSelesai: () => void }) {
  const router = useRouter();
  const [isian, setIsian] = useState<Isian>(() => isianAwal(guru));
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  function ubah<K extends keyof Isian>(kunci: K, nilai: Isian[K]) {
    setIsian((s) => ({ ...s, [kunci]: nilai }));
  }

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProses(true);
    setGalat(null);
    const pesan = await kirimData(guru ? `/api/admin/guru/${guru.id}` : '/api/admin/guru', guru ? 'PATCH' : 'POST', isian);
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
          <label className="label" htmlFor="guru-jenis">
            Jenis nomor
          </label>
          <select id="guru-jenis" className="input" value={isian.jenisNomor} onChange={(e) => ubah('jenisNomor', pilihJenis(e.target.value))}>
            {JENIS_NOMOR_GURU.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="guru-nomor">
            Nomor induk
          </label>
          <input id="guru-nomor" className="input font-mono" required inputMode="numeric" maxLength={20} placeholder="Angka saja" value={isian.nomorInduk} onChange={(e) => ubah('nomorInduk', e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="guru-nama">
            Nama lengkap (boleh dengan gelar)
          </label>
          <input id="guru-nama" className="input" required maxLength={100} value={isian.nama} onChange={(e) => ubah('nama', e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="guru-lahir">
            Tanggal lahir
          </label>
          <input
            id="guru-lahir"
            type="date"
            className="input"
            required
            min={`${TAHUN_LAHIR_GURU.dari}-01-01`}
            max={`${TAHUN_LAHIR_GURU.sampai}-12-31`}
            value={isian.tglLahir}
            onChange={(e) => ubah('tglLahir', e.target.value)}
          />
        </div>
        {guru && (
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input type="checkbox" className="h-5 w-5 accent-navy" checked={isian.aktif} onChange={(e) => ubah('aktif', e.target.checked)} />
              Akun aktif
            </label>
          </div>
        )}
      </div>
      <p className="text-xs text-slate-500">
        {guru
          ? 'Mengubah tanggal lahir tidak mengubah password. Untuk mengembalikan password, pakai tombol Reset password. Akun yang dinonaktifkan tidak bisa login, dan sesinya ikut diakhiri.'
          : 'Password awal guru adalah tanggal lahirnya (YYYYMMDD). Guru wajib menggantinya saat login pertama.'}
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

function pilihJenis(teks: string): JenisNomorGuru {
  return JENIS_NOMOR_GURU.find((j) => j === teks) ?? 'NUPTK';
}

function isianAwal(guru: GuruForm | undefined): Isian {
  return {
    nomorInduk: guru?.nomorInduk ?? '',
    jenisNomor: pilihJenis(guru?.jenisNomor ?? ''),
    nama: guru?.nama ?? '',
    tglLahir: guru ? tanggalIso(guru.tglLahir) : '',
    aktif: guru?.aktif ?? true,
  };
}
