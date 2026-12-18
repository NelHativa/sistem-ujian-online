'use client';

import { RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PERISTIWA_PASSWORD_SISWA_BERUBAH } from '@/components/admin/data/PasswordSiswa';
import { kirimData } from '@/components/kirimData';

export function TombolResetPassword({ tipe, id, nama }: { tipe: 'SISWA' | 'GURU'; id: number; nama: string }) {
  const router = useRouter();
  const [galat, setGalat] = useState<string | null>(null);
  const [status, setStatus] = useState<'diam' | 'proses' | 'selesai'>('diam');

  async function reset() {
    if (!confirm(`Reset password ${nama} ke tanggal lahir (YYYYMMDD)? ${nama} akan keluar dari semua perangkat yang sedang login dan harus login lagi dengan password baru.`)) return;
    setStatus('proses');
    setGalat(null);
    const pesan = await kirimData('/api/admin/reset-password', 'POST', { tipe, id });
    if (pesan) {
      setGalat(pesan);
      return setStatus('diam');
    }
    if (tipe === 'SISWA') window.dispatchEvent(new Event(PERISTIWA_PASSWORD_SISWA_BERUBAH));
    setStatus('selesai');
    router.refresh();
  }

  if (status === 'selesai') return <span className="lencana bg-emerald-100 text-emerald-700">Direset</span>;
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button className="btn btn-kecil border border-slate-300 bg-white text-slate-700 hover:border-navy hover:text-navy" onClick={reset} disabled={status === 'proses'}>
        <RotateCcw className="h-3.5 w-3.5" /> Reset password
      </button>
      {galat && (
        <span role="alert" className="max-w-xs text-xs font-medium text-rose-700">
          {galat}
        </span>
      )}
    </span>
  );
}
