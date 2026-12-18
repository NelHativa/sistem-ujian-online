'use client';

import { Loader2, Pencil, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Modal } from '@/components/Modal';
import { LABEL_SEMESTER, type PeriodeTersimpan } from '@/lib/aturanPeriode';
import { kirimData } from '@/components/kirimData';

/** Tombol "Tambah periode", atau "Ubah" bila `periode` diisi. Hanya Admin Utama yang melihat halaman ini. */
export function TombolFormPeriode({ periode }: { periode?: PeriodeTersimpan }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      {periode ? (
        <button className="btn-garis btn-kecil" onClick={() => setBuka(true)}>
          <Pencil className="h-3.5 w-3.5" /> Ubah
        </button>
      ) : (
        <button className="btn-primer" onClick={() => setBuka(true)}>
          <Plus className="h-4 w-4" /> Tambah periode
        </button>
      )}
      {buka && (
        <Modal label={periode ? 'Ubah periode semester' : 'Tambah periode semester'} onTutup={() => setBuka(false)}>
          <FormPeriode periode={periode} onSelesai={() => setBuka(false)} />
        </Modal>
      )}
    </>
  );
}

function FormPeriode({ periode, onSelesai }: { periode?: PeriodeTersimpan; onSelesai: () => void }) {
  const router = useRouter();
  const [tahunAjaran, setTahunAjaran] = useState(periode?.tahunAjaran ?? '');
  const [semester, setSemester] = useState<string>(periode?.semester ?? 'GANJIL');
  const [mulai, setMulai] = useState(periode?.mulai ?? '');
  const [selesai, setSelesai] = useState(periode?.selesai ?? '');
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProses(true);
    setGalat(null);
    const url = periode ? `/api/admin/periode/${periode.id}` : '/api/admin/periode';
    const pesan = await kirimData(url, periode ? 'PATCH' : 'POST', { tahunAjaran, semester, mulai, selesai });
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
          <label className="label" htmlFor="periode-tahun">
            Tahun ajaran
          </label>
          <input
            id="periode-tahun"
            className="input"
            required
            maxLength={9}
            placeholder="Contoh: 2026/2027"
            value={tahunAjaran}
            onChange={(e) => setTahunAjaran(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="periode-semester">
            Semester
          </label>
          <select id="periode-semester" className="input" value={semester} onChange={(e) => setSemester(e.target.value)}>
            {Object.entries(LABEL_SEMESTER).map(([kode, label]) => (
              <option key={kode} value={kode}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="periode-mulai">
            Tanggal mulai
          </label>
          <input id="periode-mulai" type="date" className="input" required value={mulai} onChange={(e) => setMulai(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="periode-selesai">
            Tanggal selesai
          </label>
          <input id="periode-selesai" type="date" className="input" required min={mulai || undefined} value={selesai} onChange={(e) => setSelesai(e.target.value)} />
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
