'use client';

import { KeyRound, Loader2, Pencil, Plus, Power } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { kirimData, kirimJson } from '@/components/kirimData';
import { Modal } from '@/components/Modal';

const PETUNJUK_HILANG = ' Perubahan mungkin sudah tersimpan: periksa daftar admin. Bila akunnya sudah ada, tekan Reset password untuk mendapat password baru.';

// Raka #9: akun admin per orang. Password awal dan hasil reset dibuat server, dan hanya tampil sekali di modal ini (state memori saja).

export type AdminForm = { id: number; username: string; nama: string; peran: 'UTAMA' | 'GRUP'; grupIds: number[] };
type PilihanGrup = { id: number; nama: string };

type Isian = { username: string; nama: string; peran: 'UTAMA' | 'GRUP'; grupIds: number[] };

/** Menampilkan password sekali. Setelah ditutup, password tidak bisa dilihat lagi. */
function PasswordSekali({ judul, username, password, onTutup }: { judul: string; username: string; password: string; onTutup: () => void }) {
  return (
    <Modal label={judul} lebar="max-w-md">
      <h2 className="text-lg font-semibold text-slate-900">{judul}</h2>
      <p className="mt-2 text-sm text-slate-600">
        Password untuk <span className="font-mono">{username}</span> hanya ditampilkan sekali dan tidak disimpan. Salin dan berikan ke pemiliknya sekarang. Pemilik wajib menggantinya saat login pertama.
      </p>
      <p className="mt-3 select-all break-all rounded border border-slate-300 bg-slate-50 p-3 text-center font-mono text-lg tracking-wide" data-testid="password-sekali">
        {password}
      </p>
      <div className="mt-4 flex justify-end">
        <button className="btn-primer" onClick={onTutup}>
          Sudah disalin, tutup
        </button>
      </div>
    </Modal>
  );
}

/** Tombol "Tambah admin", atau "Ubah" bila `admin` diisi. */
export function TombolFormAdmin({ admin, grup, diriSendiri = false }: { admin?: AdminForm; grup: PilihanGrup[]; diriSendiri?: boolean }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [baru, setBaru] = useState<{ username: string; password: string } | null>(null);
  return (
    <>
      {admin ? (
        <button className="btn-garis btn-kecil" onClick={() => setBuka(true)}>
          <Pencil className="h-3.5 w-3.5" /> Ubah
        </button>
      ) : (
        <button className="btn-primer" onClick={() => setBuka(true)}>
          <Plus className="h-4 w-4" /> Tambah admin
        </button>
      )}
      {buka && (
        <Modal label={admin ? 'Ubah admin' : 'Tambah admin'} lebar="max-w-lg" onTutup={() => setBuka(false)}>
          <FormAdmin
            admin={admin}
            grup={grup}
            diriSendiri={diriSendiri}
            onSelesai={(hasil) => {
              setBuka(false);
              if (hasil) setBaru(hasil);
              else router.refresh();
            }}
            onBatal={() => setBuka(false)}
          />
        </Modal>
      )}
      {baru && (
        <PasswordSekali
          judul="Akun admin dibuat"
          username={baru.username}
          password={baru.password}
          onTutup={() => {
            setBaru(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function FormAdmin({
  admin,
  grup,
  diriSendiri,
  onSelesai,
  onBatal,
}: {
  admin?: AdminForm;
  grup: PilihanGrup[];
  diriSendiri: boolean;
  onSelesai: (hasil: { username: string; password: string } | null) => void;
  onBatal: () => void;
}) {
  const router = useRouter();
  const [isian, setIsian] = useState<Isian>({ username: admin?.username ?? '', nama: admin?.nama ?? '', peran: admin?.peran ?? 'GRUP', grupIds: admin?.grupIds ?? [] });
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const ubah = <K extends keyof Isian>(kunci: K, nilai: Isian[K]) => setIsian((s) => ({ ...s, [kunci]: nilai }));
  const alihkanGrup = (id: number) => ubah('grupIds', isian.grupIds.includes(id) ? isian.grupIds.filter((g) => g !== id) : [...isian.grupIds, id]);

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProses(true);
    setGalat(null);
    if (admin) {
      const pesan = await kirimData(`/api/admin/admin/${admin.id}`, 'PATCH', { aksi: 'UBAH', nama: isian.nama, peran: isian.peran, grupIds: isian.grupIds });
      setProses(false);
      if (pesan) return setGalat(pesan);
      return onSelesai(null);
    }
    const r = await kirimJson<{ username: string; password: string }>('/api/admin/admin', 'POST', isian);
    setProses(false);
    if (!r.ok) {
      if (r.hilang) {
        setGalat(r.pesan + PETUNJUK_HILANG);
        router.refresh();
      } else setGalat(r.pesan);
      return;
    }
    onSelesai({ username: r.isi.username, password: r.isi.password });
  }

  return (
    <form onSubmit={simpan} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="admin-username">
            Username
          </label>
          <input
            id="admin-username"
            className="input font-mono"
            required
            minLength={3}
            maxLength={32}
            disabled={!!admin}
            placeholder="huruf, angka, titik, _ atau -"
            value={isian.username}
            onChange={(e) => ubah('username', e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="admin-nama">
            Nama
          </label>
          <input id="admin-nama" className="input" required maxLength={100} value={isian.nama} onChange={(e) => ubah('nama', e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="admin-peran">
            Peran
          </label>
          <select id="admin-peran" className="input" value={isian.peran} disabled={diriSendiri} onChange={(e) => ubah('peran', e.target.value === 'UTAMA' ? 'UTAMA' : 'GRUP')}>
            <option value="GRUP">Admin Grup (hanya grup yang dipilih)</option>
            <option value="UTAMA">Admin Utama (semua grup dan pengaturan)</option>
          </select>
          {diriSendiri && <p className="mt-1 text-xs text-slate-500">Peran akun Anda sendiri tidak bisa diturunkan.</p>}
        </div>
        {isian.peran === 'GRUP' && (
          <fieldset className="sm:col-span-2">
            <legend className="label">Grup kelas (minimal satu)</legend>
            <div className="flex flex-wrap gap-3">
              {grup.map((g) => (
                <label key={g.id} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" className="h-5 w-5 accent-navy" checked={isian.grupIds.includes(g.id)} onChange={() => alihkanGrup(g.id)} />
                  {g.nama}
                </label>
              ))}
              {grup.length === 0 && <span className="text-sm text-slate-500">Belum ada grup kelas.</span>}
            </div>
          </fieldset>
        )}
      </div>
      {!admin && <p className="text-xs text-slate-500">Password awal dibuat acak oleh sistem dan ditampilkan sekali setelah akun dibuat. Admin wajib menggantinya saat login pertama.</p>}
      {galat && (
        <p role="alert" className="text-sm font-medium text-rose-700">
          {galat}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-garis" onClick={onBatal} disabled={proses}>
          Batal
        </button>
        <button type="submit" className="btn-primer" disabled={proses}>
          {proses && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
        </button>
      </div>
    </form>
  );
}

/** Tombol aktifkan/nonaktifkan dan reset password satu akun admin. Untuk akun sendiri keduanya tidak tersedia. */
export function AksiAkunAdmin({ id, username, nama, aktif, diriSendiri }: { id: number; username: string; nama: string; aktif: boolean; diriSendiri: boolean }) {
  const router = useRouter();
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [sandi, setSandi] = useState<string | null>(null);

  if (diriSendiri) return <span className="text-xs text-slate-500">Akun Anda</span>;

  async function ubahStatus() {
    const pesanKonfirmasi = aktif ? `Nonaktifkan ${nama}? ${nama} langsung keluar dari semua perangkat dan tidak bisa login.` : `Aktifkan kembali ${nama}?`;
    if (!confirm(pesanKonfirmasi)) return;
    setProses(true);
    setGalat(null);
    const pesan = await kirimData(`/api/admin/admin/${id}`, 'PATCH', { aksi: aktif ? 'NONAKTIFKAN' : 'AKTIFKAN' });
    setProses(false);
    if (pesan) return setGalat(pesan);
    router.refresh();
  }

  async function reset() {
    if (!confirm(`Reset password ${nama}? Password baru acak ditampilkan sekali, ${nama} keluar dari semua perangkat dan wajib menggantinya saat login.`)) return;
    setProses(true);
    setGalat(null);
    const r = await kirimJson<{ password: string }>(`/api/admin/admin/${id}`, 'PATCH', { aksi: 'RESET_PASSWORD' });
    setProses(false);
    if (!r.ok) {
      setGalat(r.hilang ? r.pesan + PETUNJUK_HILANG : r.pesan);
      if (r.hilang) router.refresh();
      return;
    }
    setSandi(r.isi.password);
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <button className="btn-garis btn-kecil" onClick={ubahStatus} disabled={proses}>
          <Power className="h-3.5 w-3.5" /> {aktif ? 'Nonaktifkan' : 'Aktifkan'}
        </button>
        <button className="btn-garis btn-kecil" onClick={reset} disabled={proses}>
          <KeyRound className="h-3.5 w-3.5" /> Reset password
        </button>
      </span>
      {galat && (
        <span role="alert" className="max-w-xs text-xs font-medium text-rose-700">
          {galat}
        </span>
      )}
      {sandi && (
        <PasswordSekali
          judul="Password direset"
          username={username}
          password={sandi}
          onTutup={() => {
            setSandi(null);
            router.refresh();
          }}
        />
      )}
    </span>
  );
}
