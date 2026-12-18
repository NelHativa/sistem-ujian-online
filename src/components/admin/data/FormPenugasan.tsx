'use client';

import { Loader2, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Modal } from '@/components/Modal';
import type { KelasPilihan } from './FormSiswa';
import { kirimData } from '@/components/kirimData';
import { TombolHapus } from './TombolHapus';

export type PenugasanGuru = { id: number; mapel: string; kelas: string; bisaHapus: boolean };

export type MapelPilihan = { id: number; nama: string };

/**
 * Tombol "Penugasan" di baris guru. Membuka daftar penugasan guru dan form tambah.
 * Semua admin bisa memakainya, tetapi penugasan hanya bisa dihapus bila kelasnya dalam cakupan admin (`bisaHapus`).
 */
export function TombolPenugasan({
  guru,
  penugasan,
  mapel,
  kelas,
}: {
  guru: { id: number; nama: string };
  penugasan: PenugasanGuru[];
  mapel: MapelPilihan[];
  kelas: KelasPilihan[];
}) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <button className="btn-garis btn-kecil" onClick={() => setBuka(true)}>
        Penugasan ({penugasan.length})
      </button>
      {buka && (
        <Modal label={`Penugasan ${guru.nama}`} lebar="max-w-lg" onTutup={() => setBuka(false)}>
          <div className="space-y-4">
            <p className="font-semibold text-navy">Penugasan {guru.nama}</p>
            {penugasan.length === 0 ? (
              <p className="text-sm text-slate-500">Guru ini belum punya penugasan.</p>
            ) : (
              <ul className="divide-y divide-slate-200">
                {penugasan.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <span>
                      {p.mapel} · {p.kelas}
                    </span>
                    {p.bisaHapus ? (
                      <TombolHapus url={`/api/admin/penugasan/${p.id}`} nama={`${p.mapel} ${p.kelas}`} jenis="penugasan" />
                    ) : (
                      <span className="text-xs text-slate-500">Di luar grup Anda</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <FormTambahPenugasan guruId={guru.id} mapel={mapel} kelas={kelas} />
          </div>
        </Modal>
      )}
    </>
  );
}

function FormTambahPenugasan({ guruId, mapel, kelas }: { guruId: number; mapel: MapelPilihan[]; kelas: KelasPilihan[] }) {
  const router = useRouter();
  const [mapelId, setMapelId] = useState(String(mapel[0]?.id ?? ''));
  const [kelasId, setKelasId] = useState(String(kelas[0]?.id ?? ''));
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const siap = mapel.length > 0 && kelas.length > 0;

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProses(true);
    setGalat(null);
    const pesan = await kirimData('/api/admin/penugasan', 'POST', { guruId: String(guruId), mapelId, kelasId });
    setProses(false);
    if (pesan) {
      setGalat(pesan);
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={simpan} className="space-y-3 border-t border-slate-200 pt-4">
      <p className="text-sm font-semibold text-slate-700">Tambah penugasan</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="penugasan-mapel">
            Mapel
          </label>
          <select id="penugasan-mapel" className="input" required disabled={!siap} value={mapelId} onChange={(e) => setMapelId(e.target.value)}>
            {mapel.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nama}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="penugasan-kelas">
            Kelas
          </label>
          <select id="penugasan-kelas" className="input" required disabled={!siap} value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
            {kelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama}
              </option>
            ))}
          </select>
        </div>
      </div>
      {!siap && <p className="text-xs text-slate-500">{mapel.length === 0 ? 'Belum ada mapel.' : 'Belum ada kelas dalam grup Anda.'}</p>}
      {galat && (
        <p role="alert" className="text-sm font-medium text-rose-700">
          {galat}
        </p>
      )}
      <div className="flex justify-end">
        <button type="submit" className="btn-primer" disabled={proses || !siap}>
          {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Tambah penugasan
        </button>
      </div>
    </form>
  );
}
