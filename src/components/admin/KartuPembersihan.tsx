'use client';

import { Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Modal } from '@/components/Modal';
import { kirimJson } from '@/components/kirimData';
import { ukuranBerkas } from '@/lib/format';
import type { HitunganPembersihan } from '@/lib/pembersihan';
import { UMUR_PEMBERSIHAN_HARI } from '@/lib/retensi';

type Jenis = 'GAMBAR_SOAL' | 'SESI_LOGIN' | 'FOTO_HITUNGAN';
type Baris = { jenis: Jenis; judul: string; keterangan: string; jumlah: number; satuan: string; ukuran: number | null; tambahan?: string };

function susunBaris(h: HitunganPembersihan): Baris[] {
  return [
    {
      jenis: 'GAMBAR_SOAL',
      judul: 'Gambar soal tak terpakai',
      keterangan: `Diunggah guru lebih dari ${UMUR_PEMBERSIHAN_HARI} hari lalu dan tidak dipakai soal mana pun.`,
      jumlah: h.gambar.jumlah,
      satuan: 'gambar',
      ukuran: h.gambar.ukuran,
    },
    { jenis: 'SESI_LOGIN', judul: 'Sesi login nonaktif', keterangan: `Tidak dipakai lebih dari ${UMUR_PEMBERSIHAN_HARI} hari.`, jumlah: h.sesiLogin.jumlah, satuan: 'sesi login', ukuran: null },
    {
      jenis: 'FOTO_HITUNGAN',
      judul: 'Foto hitungan',
      keterangan: `Sesi yang semua kelasnya sudah dikunci nilainya sedikitnya ${UMUR_PEMBERSIHAN_HARI} hari (${h.foto.sesi} sesi), termasuk sisa file sesi yang sudah dihapus.`,
      jumlah: h.foto.jumlah,
      satuan: 'file',
      ukuran: h.foto.ukuran,
      tambahan: h.foto.yatim.jumlah > 0 ? `termasuk ${ringkas({ jumlah: h.foto.yatim.jumlah, satuan: 'file', ukuran: h.foto.yatim.ukuran })} dari sesi yang sudah tidak ada atau sudah dipurge` : undefined,
    },
  ];
}

const ringkas = (b: Pick<Baris, 'jumlah' | 'satuan' | 'ukuran'>) => `${b.jumlah} ${b.satuan}${b.ukuran ? ` (${ukuranBerkas(b.ukuran)})` : ''}`;

/** P3-08: kartu "Pembersihan data" di halaman jadwal sesi (Admin Utama). Hitungannya baru dimuat saat tombol Hitung ditekan dan tidak menghapus apa pun. */
export function KartuPembersihan() {
  const [hitungan, setHitungan] = useState<HitunganPembersihan | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [pilih, setPilih] = useState<Baris | null>(null);
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);

  const muat = useCallback(async () => {
    setMemuat(true);
    const r = await kirimJson<HitunganPembersihan>('/api/admin/pembersihan', 'GET');
    setMemuat(false);
    if (r.ok) {
      setHitungan(r.isi);
      setGalat(null);
    } else setGalat(r.pesan);
  }, []);

  async function jalankan(b: Baris) {
    setProses(true);
    setGalat(null);
    const r = await kirimJson<{ jumlah: number; ukuran?: number; gagal?: number }>('/api/admin/pembersihan', 'POST', { jenis: b.jenis });
    setProses(false);
    setPilih(null);
    if (!r.ok) setGalat(r.hilang ? `${r.pesan} Pembersihan mungkin sudah berjalan; periksa hitungan terbaru.` : r.pesan);
    else setPesan(`${b.judul}: ${ringkas({ jumlah: r.isi.jumlah, satuan: b.satuan, ukuran: r.isi.ukuran ?? null })} dihapus${r.isi.gagal ? `, ${r.isi.gagal} gagal (lihat log server)` : ''}.`);
    await muat();
  }

  return (
    <section className="kartu mb-6 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold">Pembersihan data</h2>
          <p className="mt-1 text-sm text-slate-600">Server memeriksa ulang syaratnya tepat sebelum menghapus. Data yang dihapus tidak dapat dikembalikan.</p>
        </div>
        <button className="btn-garis btn-kecil" onClick={() => void muat()} disabled={memuat || proses} aria-busy={memuat}>
          {memuat ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} {hitungan ? 'Hitung ulang' : 'Hitung'}
        </button>
      </div>
      {galat && <p role="status" aria-live="polite" className="mt-3 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{galat}</p>}
      {pesan && <p role="status" aria-live="polite" className="mt-3 rounded-lg bg-emerald-50 p-2.5 text-sm text-emerald-800">{pesan}</p>}
      {hitungan && (
        <ul className="mt-3 divide-y divide-slate-100">
          {susunBaris(hitungan).map((b) => (
            <li key={b.jenis} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{b.judul}</div>
                <div className="text-xs text-slate-500">{b.keterangan}</div>
                {b.tambahan && <div className="text-xs text-slate-500">{b.tambahan}</div>}
              </div>
              <div className="angka text-sm font-semibold">{ringkas(b)}</div>
              <button className="btn-garis btn-kecil text-rose-700" disabled={b.jumlah === 0 || proses} onClick={() => setPilih(b)}>
                <Trash2 className="h-3.5 w-3.5" /> Hapus
              </button>
            </li>
          ))}
        </ul>
      )}
      {!hitungan && memuat && <p role="status" className="mt-3 text-sm text-slate-500">Menghitung…</p>}
      {!hitungan && !memuat && !galat && <p className="mt-3 text-sm text-slate-500">Tekan Hitung untuk melihat data yang bisa dibersihkan. Hitungan tidak menghapus apa pun.</p>}
      {pilih && (
        <Modal label={`Hapus ${pilih.judul.toLowerCase()}`} onTutup={() => !proses && setPilih(null)}>
          <h3 className="text-lg font-bold">Hapus {ringkas(pilih)}?</h3>
          <p className="mt-2 text-sm text-slate-600">
            {pilih.judul}: {pilih.keterangan} Jumlah yang benar-benar dihapus bisa sedikit berbeda bila datanya berubah sejak dihitung. Tindakan ini dicatat di log.
          </p>
          <div className="mt-5 flex gap-2">
            <button className="btn-garis flex-1" onClick={() => setPilih(null)} disabled={proses}>
              Batal
            </button>
            <button className="btn-bahaya flex-1" onClick={() => void jalankan(pilih)} disabled={proses}>
              {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Ya, hapus
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
