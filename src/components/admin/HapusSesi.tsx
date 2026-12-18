'use client';

import { Loader2, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Modal } from '@/components/Modal';
import { kirimData } from '@/components/kirimData';

/**
 * Tombol hapus sesi dengan konfirmasi (Raka #11). Hanya ditampilkan selama belum ada siswa yang masuk; server tetap memeriksa ulang
 * di dalam transaksinya dan menolak bila ada siswa yang masuk bersamaan. `keJadwal`: setelah dihapus, pindah ke halaman jadwal.
 */
export function HapusSesi({ sesiId, judul, keJadwal = false, kecil = false }: { sesiId: number; judul: string; keJadwal?: boolean; kecil?: boolean }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function hapus() {
    setProses(true);
    setGalat(null);
    const g = await kirimData(`/api/admin/sesi/${sesiId}`, 'DELETE');
    setProses(false);
    if (g) return setGalat(g);
    setBuka(false);
    if (keJadwal) router.push('/admin/beranda');
    router.refresh();
  }

  return (
    <>
      <button
        className={`btn-garis ${kecil ? 'btn-kecil' : ''} text-rose-700`}
        onClick={() => {
          setGalat(null);
          setBuka(true);
        }}
      >
        <Trash2 className="h-3.5 w-3.5" /> Hapus
      </button>
      {buka && (
        <Modal label="Hapus sesi" onTutup={() => !proses && setBuka(false)}>
          <h3 className="text-lg font-bold">Hapus sesi ini?</h3>
          <p className="mt-2 text-sm text-slate-600">
            <strong>{judul}</strong> beserta daftar pesertanya akan dihapus. Belum ada siswa yang masuk, jadi tidak ada jawaban yang hilang. Tindakan ini dicatat di log dan
            tidak dapat dibatalkan.
          </p>
          {galat && <p className="mt-3 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{galat}</p>}
          <div className="mt-5 flex gap-2">
            <button className="btn-garis flex-1" onClick={() => setBuka(false)} disabled={proses}>
              Batal
            </button>
            <button className="btn-bahaya flex-1" onClick={hapus} disabled={proses}>
              {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Ya, hapus
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
