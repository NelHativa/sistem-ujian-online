'use client';

import { Loader2, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { kirimJson } from '@/components/kirimData';
import { BATAS_RUANG } from '@/lib/beritaAcara';
import { jam } from '@/lib/format';
import { JAM_MS, MENIT_MS } from '@/lib/satuanWaktu';
import { GuruPilihan, PilihPengawas } from './PilihPengawas';

type Siswa = { id: number; nama: string; kelas: string; noUrut: number };

export function FormSusulan({
  sesiIndukId,
  siswa,
  guru,
  tanggalAwal,
  batasDefault,
}: {
  sesiIndukId: number;
  siswa: Siswa[];
  guru: GuruPilihan[];
  tanggalAwal: string;
  batasDefault: number;
}) {
  const [pengawas, setPengawas] = useState<number[]>([]);
  const router = useRouter();
  const sekarang = new Date(Date.now() + 5 * MENIT_MS);
  const [tanggal, setTanggal] = useState(tanggalAwal);
  const [mulai, setMulai] = useState(jam(sekarang));
  const [selesai, setSelesai] = useState(jam(new Date(sekarang.getTime() + JAM_MS)));
  const [batas, setBatas] = useState(String(batasDefault));
  const [ruang, setRuang] = useState('');
  const [pilih, setPilih] = useState<number[]>(siswa.map((s) => s.id));
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  async function simpan() {
    setProses(true);
    setGalat(null);
    const r = await kirimJson<{ id: number }>('/api/admin/sesi', 'POST', {
      tipe: 'SUSULAN',
      sesiIndukId,
      tanggal,
      jamMulai: mulai,
      jamSelesai: selesai,
      batasTerlambat: batas,
      siswaIds: pilih,
      pengawasIds: pengawas,
      ruang,
    });
    setProses(false);
    if (!r.ok) return setGalat(r.pesan);
    router.push(`/admin/sesi/${r.isi.id}`);
  }
  return (
    <div className="kartu p-5">
      <span className="label">Siswa dari daftar Tidak hadir</span>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-2">
        {siswa.map((s) => (
          <li key={s.id}>
            <label className={`flex h-full cursor-pointer items-center gap-3 rounded-xl border-2 p-3 ${pilih.includes(s.id) ? 'border-navy bg-navy-light' : 'border-slate-200'}`}>
              <input
                type="checkbox"
                className="h-4 w-4 accent-navy"
                checked={pilih.includes(s.id)}
                onChange={(e) => setPilih((x) => (e.target.checked ? [...x, s.id] : x.filter((y) => y !== s.id)))}
              />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{s.nama}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
                  {s.kelas} · No. {s.noUrut}
                </span>
              </span>
            </label>
          </li>
        ))}
        {!siswa.length && (
          <li className="rounded-xl border border-slate-200 p-4 text-sm text-slate-500">
            Tidak ada siswa yang dapat mengikuti susulan. Siswa yang sudah mengumpulkan, sudah dijadwalkan susulan lain, atau tidak lagi aktif tidak ditampilkan.
          </li>
        )}
      </ul>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Tanggal</label>
          <input type="date" className="input" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
        </div>
        <div>
          <label className="label">Jam mulai (WIB)</label>
          <input type="time" className="input" value={mulai} onChange={(e) => setMulai(e.target.value)} />
        </div>
        <div>
          <label className="label">Jam selesai (WIB)</label>
          <input type="time" className="input" value={selesai} onChange={(e) => setSelesai(e.target.value)} />
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Batas keterlambatan (menit setelah mulai)</label>
          <input type="number" min={0} max={120} className="input" value={batas} onChange={(e) => setBatas(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="ruang-susulan">
            Ruang (opsional)
          </label>
          <input id="ruang-susulan" className="input" value={ruang} maxLength={BATAS_RUANG} placeholder="mis. Ruang 07" onChange={(e) => setRuang(e.target.value)} />
        </div>
      </div>
      <div className="mt-4">
        <PilihPengawas guru={guru} pilih={pengawas} onUbah={setPengawas} />
      </div>
      {galat && <p className="mt-3 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{galat}</p>}
      <button className="btn-primer mt-4" onClick={simpan} disabled={proses || !pilih.length}>
        {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Buat sesi susulan ({pilih.length} siswa)
      </button>
    </div>
  );
}
