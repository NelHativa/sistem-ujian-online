'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { catatKetukan } from '@/lib/ketukRahasia';
import { LoginForm } from './LoginForm';
import { Lambang } from './Logo';

/**
 * Halaman utama: pilih login sebagai Murid atau Guru (Saran #1).
 * Admin tidak punya tombol maupun halaman login. Form-nya muncul di kartu ini setelah logo diketuk 5 kali dalam 3 detik.
 */
export function PilihPeran() {
  const [admin, setAdmin] = useState(false);
  const ketukan = useRef<number[]>([]);

  function ketukLogo() {
    const h = catatKetukan(ketukan.current, performance.now());
    ketukan.current = h.riwayat;
    if (h.terbuka) setAdmin(true);
  }

  return (
    <main className="latar-pola flex min-h-dvh items-center justify-center px-4 py-10">
      <div key={admin ? 'admin' : 'pilih'} className="kartu w-full max-w-sm p-6 shadow-xl shadow-navy/5 sm:p-8" data-masuk>
        <div className="flex items-center justify-center gap-3">
          {/* Sengaja bukan tombol: tidak tampak bisa diketuk, tidak bisa difokus, dan tidak memberi umpan balik. */}
          <span onClick={ketukLogo} className="shrink-0 select-none [touch-action:manipulation]">
            <Lambang className="h-12 w-12" />
          </span>
          <div className="leading-tight">
            <div className="font-heading font-bold text-slate-900">
              Yayasan Pendidikan <br />
              Bina Taruna Jaya Medan
            </div>
            <div className="mt-0.5 text-xs text-slate-500">Sistem Ujian Online</div>
          </div>
        </div>

        {admin ? (
          <>
            <h1 className="mt-6 text-xl font-bold text-slate-900">Masuk sebagai admin</h1>
            <div className="mt-5">
              <LoginForm peran="ADMIN" labelId="ID admin" placeholderId="mis. admin.xi" labelPassword="Password" placeholderPassword="Password admin" />
            </div>
            <button type="button" onClick={() => setAdmin(false)} className="mt-5 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
              <ArrowLeft className="h-4 w-4" /> Kembali
            </button>
          </>
        ) : (
          <>
            <div className="mt-6 text-center">
              <h1 className="text-2xl font-bold text-navy">Selamat Datang</h1>
              <p className="mt-1 text-sm font-medium text-navy/80">Pilih login sebagai apa</p>
            </div>
            <div className="mt-6 space-y-3">
              <Link href="/siswa" className="btn-primer w-full">
                Murid
              </Link>
              <Link href="/guru" className="btn w-full border-2 border-navy bg-white text-navy hover:bg-navy-light">
                Guru
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
