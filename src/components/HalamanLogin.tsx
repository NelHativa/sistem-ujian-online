'use client';

import { ArrowLeft } from 'lucide-react';
import { useRef, useState } from 'react';
import { catatKetukan } from '@/lib/ketukRahasia';
import { LoginForm } from './LoginForm';
import { LoginShell } from './LoginShell';

/**
 * Satu halaman login untuk siswa dan guru (Saran #13). Admin tidak punya tombol maupun petunjuk di sini: form-nya muncul
 * di tempat yang sama setelah logo sekolah diketuk 5 kali dalam 3 detik (Saran #1).
 */
export function HalamanLogin({ judulLogin, tahun }: { judulLogin: string; tahun: string }) {
  const [admin, setAdmin] = useState(false);
  const ketukan = useRef<number[]>([]);

  function ketukLogo() {
    const h = catatKetukan(ketukan.current, performance.now());
    ketukan.current = h.riwayat;
    if (h.terbuka) setAdmin(true);
  }

  return (
    <LoginShell judulLogin={judulLogin} tahun={tahun} onKetukLogo={ketukLogo}>
      <h2 className="sr-only">Masuk</h2>
      {admin && <span className="lencana mb-4 bg-emas-light text-amber-900">Admin</span>}
      {/* key: isian ID, password, dan captcha dimulai dari awal saat berpindah form. */}
      <LoginForm key={admin ? 'admin' : 'umum'} admin={admin} />
      {admin && (
        <button type="button" onClick={() => setAdmin(false)} className="mt-5 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
          <ArrowLeft className="h-4 w-4" /> Kembali
        </button>
      )}
    </LoginShell>
  );
}
