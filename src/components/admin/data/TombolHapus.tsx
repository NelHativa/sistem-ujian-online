'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { kirimData } from './kirimData';

/** Tombol Hapus dengan konfirmasi. Galat dari server (mis. masih dipakai data lain) ditampilkan apa adanya. */
export function TombolHapus({ url, nama, jenis }: { url: string; nama: string; jenis: string }) {
  const router = useRouter();
  const [proses, setProses] = useState(false);

  async function hapus() {
    if (!confirm(`Hapus ${jenis} ${nama}? Tindakan ini tidak dapat dibatalkan.`)) return;
    setProses(true);
    const pesan = await kirimData(url, 'DELETE');
    setProses(false);
    if (pesan) {
      alert(pesan);
      return;
    }
    router.refresh();
  }

  return (
    <button className="btn-garis btn-kecil hover:border-rose-600 hover:text-rose-700" onClick={hapus} disabled={proses}>
      <Trash2 className="h-3.5 w-3.5" /> Hapus
    </button>
  );
}
