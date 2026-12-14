'use client';

import { Pencil } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Modal } from '@/components/Modal';

type DataSiswa = {
  id: number;
  nis: string;
  nisn: string | null;
  nama: string;
  tglLahir: string;
  jk: string;
  noUrut: number;
  kelasId: number;
  passwordTeks: string | null;
};

type DataGuru = {
  id: number;
  nomorInduk: string;
  jenisNomor: string;
  nama: string;
  tglLahir: string;
  passwordTeks: string | null;
};

const JENIS_NOMOR = ['NUPTK', 'NRG', 'NPK', 'INTERNAL'];

export function TombolEditSiswa({ siswa, kelas }: { siswa: DataSiswa; kelas: { id: number; nama: string }[] }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <TombolBuka onClick={() => setBuka(true)} />
      {buka && <FormSiswa siswa={siswa} kelas={kelas} onTutup={() => setBuka(false)} />}
    </>
  );
}

export function TombolEditGuru({ guru }: { guru: DataGuru }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <TombolBuka onClick={() => setBuka(true)} />
      {buka && <FormGuru guru={guru} onTutup={() => setBuka(false)} />}
    </>
  );
}

function TombolBuka({ onClick }: { onClick: () => void }) {
  return (
    <button className="btn btn-kecil border border-slate-300 bg-white text-slate-700 hover:border-navy hover:text-navy" onClick={onClick}>
      <Pencil className="h-3.5 w-3.5" /> Edit
    </button>
  );
}

/** Mengembalikan pesan galat untuk ditampilkan di modal, atau null bila berhasil. */
async function simpanAkun(body: Record<string, unknown>): Promise<string | null> {
  try {
    const r = await fetch('/api/admin/akun', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) return null;
    const j = await r.json().catch(() => ({}));
    return j.pesan ?? 'Gagal menyimpan data akun.';
  } catch {
    return 'Tidak dapat terhubung ke server. Periksa koneksi Wi-Fi.';
  }
}

function FormSiswa({ siswa, kelas, onTutup }: { siswa: DataSiswa; kelas: { id: number; nama: string }[]; onTutup: () => void }) {
  const router = useRouter();
  const [nis, setNis] = useState(siswa.nis);
  const [nisn, setNisn] = useState(siswa.nisn ?? '');
  const [nama, setNama] = useState(siswa.nama);
  const [tglLahir, setTglLahir] = useState(siswa.tglLahir);
  const [jk, setJk] = useState(siswa.jk);
  const [noUrut, setNoUrut] = useState(String(siswa.noUrut));
  const [kelasId, setKelasId] = useState(String(siswa.kelasId));
  const [passwordBaru, setPasswordBaru] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    setProses(true);
    const pesan = await simpanAkun({ tipe: 'SISWA', id: siswa.id, passwordBaru, data: { nis, nisn, nama, tglLahir, jk, noUrut, kelasId } });
    setProses(false);
    if (pesan) return setGalat(pesan);
    onTutup();
    router.refresh();
  }

  return (
    <Modal label="Edit data siswa" onTutup={onTutup} lebar="max-w-xl">
      <form onSubmit={simpan} className="space-y-4" noValidate>
        <div>
          <h2 className="text-lg font-bold">Edit data siswa</h2>
          <p className="mt-1 text-sm text-slate-600">Login memakai NISN bila diisi, atau NIS bila NISN kosong.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Isian id="siswa-nama" label="Nama" penuh>
            <input id="siswa-nama" className="input" value={nama} onChange={(e) => setNama(e.target.value)} />
          </Isian>
          <Isian id="siswa-nis" label="NIS">
            <input id="siswa-nis" className="input font-mono" value={nis} onChange={(e) => setNis(e.target.value)} />
          </Isian>
          <Isian id="siswa-nisn" label="NISN (10 digit, boleh kosong)">
            <input id="siswa-nisn" className="input font-mono" value={nisn} onChange={(e) => setNisn(e.target.value)} />
          </Isian>
          <Isian id="siswa-tgl" label="Tgl lahir (YYYYMMDD)">
            <input id="siswa-tgl" className="input font-mono" value={tglLahir} inputMode="numeric" maxLength={8} onChange={(e) => setTglLahir(e.target.value)} />
          </Isian>
          <Isian id="siswa-jk" label="Jenis kelamin">
            <select id="siswa-jk" className="input" value={jk} onChange={(e) => setJk(e.target.value)}>
              <option value="L">L (laki-laki)</option>
              <option value="P">P (perempuan)</option>
            </select>
          </Isian>
          <Isian id="siswa-kelas" label="Kelas">
            <select id="siswa-kelas" className="input" value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
              {kelas.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </select>
          </Isian>
          <Isian id="siswa-urut" label="No. urut">
            <input id="siswa-urut" type="number" min={1} max={999} className="input angka" value={noUrut} onChange={(e) => setNoUrut(e.target.value)} />
          </Isian>
        </div>
        <BagianPassword passwordTeks={siswa.passwordTeks} nilai={passwordBaru} onUbah={setPasswordBaru} />
        <AksiForm galat={galat} proses={proses} onTutup={onTutup} />
      </form>
    </Modal>
  );
}

function FormGuru({ guru, onTutup }: { guru: DataGuru; onTutup: () => void }) {
  const router = useRouter();
  const [nama, setNama] = useState(guru.nama);
  const [jenisNomor, setJenisNomor] = useState(guru.jenisNomor);
  const [nomorInduk, setNomorInduk] = useState(guru.nomorInduk);
  const [tglLahir, setTglLahir] = useState(guru.tglLahir);
  const [passwordBaru, setPasswordBaru] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    setProses(true);
    const pesan = await simpanAkun({ tipe: 'GURU', id: guru.id, passwordBaru, data: { nama, jenisNomor, nomorInduk, tglLahir } });
    setProses(false);
    if (pesan) return setGalat(pesan);
    onTutup();
    router.refresh();
  }

  return (
    <Modal label="Edit data guru" onTutup={onTutup} lebar="max-w-xl">
      <form onSubmit={simpan} className="space-y-4" noValidate>
        <div>
          <h2 className="text-lg font-bold">Edit data guru</h2>
          <p className="mt-1 text-sm text-slate-600">Nomor induk dipakai sebagai username login guru.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Isian id="guru-nama" label="Nama" penuh>
            <input id="guru-nama" className="input" value={nama} onChange={(e) => setNama(e.target.value)} />
          </Isian>
          <Isian id="guru-jenis" label="Jenis nomor">
            <select id="guru-jenis" className="input" value={jenisNomor} onChange={(e) => setJenisNomor(e.target.value)}>
              {JENIS_NOMOR.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </Isian>
          <Isian id="guru-induk" label="Nomor induk (username)">
            <input id="guru-induk" className="input font-mono" value={nomorInduk} onChange={(e) => setNomorInduk(e.target.value)} />
          </Isian>
          <Isian id="guru-tgl" label="Tgl lahir (YYYYMMDD)">
            <input id="guru-tgl" className="input font-mono" value={tglLahir} inputMode="numeric" maxLength={8} onChange={(e) => setTglLahir(e.target.value)} />
          </Isian>
        </div>
        <BagianPassword passwordTeks={guru.passwordTeks} nilai={passwordBaru} onUbah={setPasswordBaru} />
        <AksiForm galat={galat} proses={proses} onTutup={onTutup} />
      </form>
    </Modal>
  );
}

function Isian({ id, label, penuh = false, children }: { id: string; label: string; penuh?: boolean; children: React.ReactNode }) {
  return (
    <div className={penuh ? 'sm:col-span-2' : undefined}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  );
}

function BagianPassword({ passwordTeks, nilai, onUbah }: { passwordTeks: string | null; nilai: string; onUbah: (nilai: string) => void }) {
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-sm text-slate-600">
        Password saat ini: <span className="font-mono text-slate-900">{passwordTeks ?? 'belum tercatat'}</span>
      </p>
      <div>
        <label className="label" htmlFor="akun-password">
          Password baru
        </label>
        <input
          id="akun-password"
          className="input font-mono"
          type="text"
          value={nilai}
          onChange={(e) => onUbah(e.target.value)}
          placeholder="Kosongkan bila tidak diubah"
          autoComplete="off"
        />
        <p className="mt-1 text-xs text-slate-500">Minimal 8 karakter.</p>
      </div>
    </div>
  );
}

function AksiForm({ galat, proses, onTutup }: { galat: string | null; proses: boolean; onTutup: () => void }) {
  return (
    <>
      {galat && <p className="rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{galat}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-garis flex-1" onClick={onTutup}>
          Batal
        </button>
        <button type="submit" className="btn-primer flex-1" disabled={proses}>
          {proses ? 'Menyimpan…' : 'Simpan'}
        </button>
      </div>
    </>
  );
}
