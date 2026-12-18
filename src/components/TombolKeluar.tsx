'use client';

import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { kirimJson } from '@/components/kirimData';

export function TombolKeluar({ peran, terang = false }: { peran: 'SISWA' | 'GURU' | 'ADMIN'; terang?: boolean }) {
  const router = useRouter();
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  async function keluar() {
    if (!confirm('Keluar dari akun ini?')) return;
    setProses(true);
    setGalat(null);
    const r = await kirimJson<{ tujuan?: string }>('/api/auth/logout', 'POST', { peran });
    setProses(false);
    if (!r.ok) return setGalat(r.pesan);
    router.replace(r.isi.tujuan ?? '/');
    router.refresh();
  }
  return (
    <span className="relative inline-flex">
      <button
        onClick={keluar}
        disabled={proses}
        className={`btn btn-kecil ${terang ? 'text-blue-100 hover:bg-white/10' : 'border border-slate-300 bg-white text-slate-700 hover:border-navy hover:text-navy'}`}
      >
        <LogOut className="h-4 w-4" /> Keluar
      </button>
      {galat && (
        <span role="alert" className="absolute right-0 top-full z-20 mt-1 w-56 rounded-lg bg-rose-50 p-2 text-xs font-medium text-rose-700 shadow">
          {galat}
        </span>
      )}
    </span>
  );
}
