'use client';

import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { kirimJson } from '@/components/kirimData';
import { Captcha, CaptchaHandle } from './Captcha';

const PESAN_JARINGAN = 'Tidak dapat terhubung ke server. Periksa koneksi Wi-Fi.';

/**
 * Form login. Siswa dan guru memakai form yang sama, dan server mengenali akunnya dari ID dan password (Saran #13).
 * `admin`: form admin, satu-satunya yang mengirim `peran`.
 */
export function LoginForm({ admin = false }: { admin?: boolean }) {
  const router = useRouter();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [lihat, setLihat] = useState(false);
  const [captcha, setCaptcha] = useState('');
  const [captchaId, setCaptchaId] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  const capRef = useRef<CaptchaHandle>(null);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setProses(true);
    setGalat(null);
    try {
      // P3-18: `hilang` (jaringan putus atau balasan sukses bukan JSON) tetap memakai pesan lama dan memuat ulang captcha.
      const r = await kirimJson<{ tujuan: string }>('/api/auth/login', 'POST', { ...(admin && { peran: 'ADMIN' }), id, password: pw, captcha, captchaId });
      if (!r.ok) {
        setGalat(r.hilang ? PESAN_JARINGAN : r.pesan);
        capRef.current?.muatUlang();
        return;
      }
      router.replace(r.isi.tujuan);
      router.refresh();
    } finally {
      setProses(false);
    }
  }

  return (
    <form onSubmit={kirim} className="space-y-4" noValidate>
      <div>
        <label className="label" htmlFor="id">
          ID
        </label>
        <input
          id="id"
          className="input font-mono"
          value={id}
          onChange={(e) => setId(e.target.value.trim())}
          autoComplete="username"
          inputMode={admin ? 'text' : 'numeric'}
          required
        />
      </div>
      <div>
        <label className="label" htmlFor="pw">
          Password
        </label>
        <div className="relative">
          {/* Tanpa keypad angka: password yang sudah diganti bisa berisi huruf. */}
          <input
            id="pw"
            className="input pr-12 font-mono"
            type={lihat ? 'text' : 'password'}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            autoComplete="current-password"
            required
          />
          <button
            type="button"
            onClick={() => setLihat((v) => !v)}
            className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:text-navy"
            aria-label={lihat ? 'Sembunyikan password' : 'Tampilkan password'}
          >
            {lihat ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      <Captcha ref={capRef} nilai={captcha} onUbah={setCaptcha} onId={setCaptchaId} />
      {galat && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700">
          {galat}
        </div>
      )}
      <button type="submit" className="btn-primer w-full" disabled={proses || !id || !pw || captcha.length < 5}>
        <LogIn className="h-4 w-4" /> {proses ? 'Memeriksa…' : 'Masuk'}
      </button>
    </form>
  );
}
