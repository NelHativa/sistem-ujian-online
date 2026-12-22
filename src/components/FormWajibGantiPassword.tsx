'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { kirimJson } from '@/components/kirimData';
import type { Peran } from '@/lib/auth';
import { panjangMinPassword, validasiPasswordBaru } from '@/lib/password';

const PESAN_JARINGAN = 'Tidak dapat terhubung ke server. Periksa koneksi Wi-Fi.';

/** Form ganti password yang wajib diisi sebelum akun bisa dipakai (akun direset admin, atau ditandai secara manual). */
export function FormWajibGantiPassword({ peran, tujuan }: { peran: Peran; tujuan: string }) {
  const router = useRouter();
  const [lama, setLama] = useState('');
  const [baru, setBaru] = useState('');
  const [ulang, setUlang] = useState('');
  const [lihat, setLihat] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    const salah = validasiPasswordBaru(baru, peran) ?? (baru !== ulang ? 'Ulangi password baru tidak sama.' : null);
    if (salah) return setGalat(salah);
    setProses(true);
    try {
      // P3-18: route ini selalu membalas `pesan` untuk galat (jawabGalatApi), jadi cadangan 'Gagal mengganti password.' memang tidak pernah tampil.
      const r = await kirimJson('/api/akun/password', 'POST', { peran, passwordLama: lama, passwordBaru: baru });
      if (!r.ok) return setGalat(r.hilang ? PESAN_JARINGAN : r.pesan);
      router.replace(tujuan);
      router.refresh();
    } finally {
      setProses(false);
    }
  }

  const tipe = lihat ? 'text' : 'password';
  return (
    <form onSubmit={kirim} className="space-y-4" noValidate>
      <div>
        <label className="label" htmlFor="pw-lama">
          Password lama
        </label>
        <input id="pw-lama" className="input font-mono" type={tipe} value={lama} onChange={(e) => setLama(e.target.value)} autoComplete="current-password" autoFocus required />
      </div>
      <div>
        <label className="label" htmlFor="pw-baru">
          Password baru
        </label>
        <input id="pw-baru" className="input font-mono" type={tipe} value={baru} onChange={(e) => setBaru(e.target.value)} autoComplete="new-password" required />
        <p className="mt-1.5 text-xs text-slate-500">Minimal {panjangMinPassword(peran)} karakter.</p>
      </div>
      <div>
        <label className="label" htmlFor="pw-ulang">
          Ulangi password baru
        </label>
        <input id="pw-ulang" className="input font-mono" type={tipe} value={ulang} onChange={(e) => setUlang(e.target.value)} autoComplete="new-password" required />
      </div>
      <button type="button" className="flex items-center gap-1.5 text-sm font-medium text-navy" onClick={() => setLihat(!lihat)}>
        {lihat ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {lihat ? 'Sembunyikan password' : 'Tampilkan password'}
      </button>
      {galat && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700">
          {galat}
        </div>
      )}
      <button type="submit" className="btn-primer w-full" disabled={proses || !lama || !baru || !ulang}>
        {proses ? 'Menyimpan…' : 'Simpan password baru'}
      </button>
    </form>
  );
}
