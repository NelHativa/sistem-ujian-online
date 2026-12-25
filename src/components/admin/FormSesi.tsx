'use client';

import { AlertTriangle, ArrowLeft, Loader2, Save } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { kirimJson } from '@/components/kirimData';
import { BATAS_RUANG } from '@/lib/beritaAcara';
import { labelPaket } from '@/lib/labelPaket';
import { GuruPilihan, PilihPengawas } from './PilihPengawas';
import { PeringatanBentrok } from './PeringatanBentrok';

type Kelas = { id: number; nama: string; tingkat: string; jumlah: number; grupId: number };
type Paket = { id: number; judul: string; tingkat: string; status: string; guru: string; soal: number };

/**
 * Isian awal saat mengubah sesi (Raka #11). `kunciIsi`: ruang tunggu sudah dibuka atau ada siswa yang masuk, jadi paket, kelas, dan batas terlambat terkunci.
 * `kunciMulai`: ujian sudah dimulai, jadi tanggal dan jam mulai terkunci. `susulan`: paket dan kelas mengikuti sesi regulernya.
 */
export type IsianUbahSesi = {
  sesiId: number;
  paketId: number;
  kelasIds: number[];
  /** Nama kelas sesi, ditampilkan apa adanya bila paket dan kelas terkunci. */
  namaKelas: string[];
  tanggal: string;
  mulai: string;
  selesai: string;
  batas: number;
  ruang: string;
  pengawasIds: number[];
  kunciIsi: boolean;
  kunciMulai: boolean;
  susulan: boolean;
};

export function FormSesi({
  kelas,
  paket,
  guru,
  tanggalAwal,
  batasDefault,
  ubah,
}: {
  kelas: Kelas[];
  paket: Paket[];
  guru: GuruPilihan[];
  tanggalAwal: string;
  batasDefault: number;
  /** Diisi saat mengubah sesi yang sudah ada (halaman `/admin/sesi/[id]/ubah`). */
  ubah?: IsianUbahSesi;
}) {
  const [pengawas, setPengawas] = useState<number[]>(ubah?.pengawasIds ?? []);
  const router = useRouter();
  const [paketId, setPaketId] = useState(ubah?.paketId ?? paket[0]?.id ?? 0);
  const [tanggal, setTanggal] = useState(ubah?.tanggal ?? tanggalAwal);
  const [mulai, setMulai] = useState(ubah?.mulai ?? '07:30');
  const [selesai, setSelesai] = useState(ubah?.selesai ?? '09:00');
  const [batas, setBatas] = useState(String(ubah?.batas ?? batasDefault));
  const [ruang, setRuang] = useState(ubah?.ruang ?? '');
  const [pilih, setPilih] = useState<number[]>(ubah?.kelasIds ?? []);
  const teksPaket = labelPaket(paket);
  const [galat, setGalat] = useState<string | null>(null);
  const [berhasil, setBerhasil] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  const kunciPaketKelas = !!ubah && (ubah.kunciIsi || ubah.susulan);
  const p = paket.find((x) => x.id === paketId);
  const kelasCocok = kelas.filter((k) => k.tingkat === p?.tingkat);
  // Satu sesi hanya boleh mencakup kelas dari satu grup: setelah memilih satu kelas, kelas grup lain dinonaktifkan.
  const grupTerpilih = kelas.find((k) => pilih.includes(k.id))?.grupId;
  const [peringatan, setPeringatan] = useState<string[]>([]);

  // Raka #11: peringatan bentrok jadwal (aturan sama dengan jadwal massal). Hanya memberi tahu; simpan tidak dihalangi.
  useEffect(() => {
    let batal = false;
    const tunda = setTimeout(async () => {
      const r = await kirimJson<{ peringatan: string[] }>('/api/admin/sesi/peringatan', 'POST', {
        paketId,
        kelasIds: pilih,
        tanggal,
        jamMulai: mulai,
        jamSelesai: selesai,
        pengawasIds: pengawas,
        kecualiSesiId: ubah?.sesiId,
      });
      if (!batal) setPeringatan(r.ok ? r.isi.peringatan : []);
    }, 400);
    return () => {
      batal = true;
      clearTimeout(tunda);
    };
  }, [paketId, pilih, tanggal, mulai, selesai, pengawas, ubah?.sesiId]);

  async function simpan() {
    setProses(true);
    setGalat(null);
    setBerhasil(null);
    if (ubah) {
      // Isian yang terkunci tidak dikirim; server hanya mengubah yang dikirim dan berbeda dari data tersimpan.
      const r = await kirimJson<{ pesan: string }>(`/api/admin/sesi/${ubah.sesiId}`, 'PATCH', {
        ...(kunciPaketKelas ? {} : { paketId, kelasIds: pilih }),
        ...(ubah.kunciIsi ? {} : { batasTerlambat: batas }),
        ...(ubah.kunciMulai ? { tanggal: ubah.tanggal, jamSelesai: selesai } : { tanggal, jamMulai: mulai, jamSelesai: selesai }),
        ruang,
        pengawasIds: pengawas,
      });
      setProses(false);
      if (!r.ok) return setGalat(r.pesan);
      setBerhasil(r.isi.pesan);
      router.refresh();
      return;
    }
    const r = await kirimJson<{ id: number }>('/api/admin/sesi', 'POST', {
      tipe: 'REGULER',
      paketId,
      tanggal,
      jamMulai: mulai,
      jamSelesai: selesai,
      batasTerlambat: batas,
      kelasIds: pilih,
      pengawasIds: pengawas,
      ruang,
    });
    setProses(false);
    if (!r.ok) return setGalat(r.pesan);
    router.push(`/admin/sesi/${r.isi.id}`);
  }

  return (
    <div className="kartu p-5">
      <div className="space-y-4">
        <div>
          <label className="label">Paket soal</label>
          <select
            className="input"
            value={paketId}
            disabled={kunciPaketKelas}
            onChange={(e) => {
              setPaketId(Number(e.target.value));
              setPilih([]);
            }}
          >
            {paket.map((x) => (
              <option key={x.id} value={x.id}>
                {teksPaket.get(x.id)}
              </option>
            ))}
          </select>
          {p?.status !== 'FINAL' && (
            <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5" /> Paket masih Draf. Sesi tetap dapat dibuat, tetapi ditandai merah dan tidak dapat dimulai sampai guru memfinalkan.
            </p>
          )}
        </div>
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label">Tanggal</label>
            <input type="date" className="input" value={tanggal} disabled={ubah?.kunciMulai} onChange={(e) => setTanggal(e.target.value)} />
          </div>
          <div>
            <label className="label">Jam mulai (WIB)</label>
            <input type="time" className="input" value={mulai} disabled={ubah?.kunciMulai} onChange={(e) => setMulai(e.target.value)} />
          </div>
          <div>
            <label className="label">Jam selesai (WIB)</label>
            <input type="time" className="input" value={selesai} onChange={(e) => setSelesai(e.target.value)} />
          </div>
          <div>
            <label className="label">Batas keterlambatan (menit setelah mulai)</label>
            <input type="number" min={0} max={120} className="input" value={batas} disabled={ubah?.kunciIsi} onChange={(e) => setBatas(e.target.value)} />
          </div>
        </div>
        {ubah?.kunciMulai && <p className="-mt-2 text-xs text-slate-500">Ujian sudah dimulai, jadi tanggal dan jam mulai tidak dapat diubah lagi.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="ruang-sesi">
              Ruang (opsional)
            </label>
            <input id="ruang-sesi" className="input" value={ruang} maxLength={BATAS_RUANG} placeholder="mis. Ruang 07 / Lab Komputer" onChange={(e) => setRuang(e.target.value)} />
          </div>
        </div>
        {ubah?.kunciIsi && (
          <p className="text-xs text-slate-500">Ruang tunggu sudah dibuka atau ada siswa yang masuk, jadi paket, kelas, dan batas keterlambatan tidak dapat diubah lagi.</p>
        )}
        {kunciPaketKelas ? (
          <div>
            <span className="label">Kelas peserta</span>
            <p className="text-sm text-slate-700">{ubah!.namaKelas.join(', ')}</p>
            {ubah!.susulan && <p className="mt-1 text-xs text-slate-500">Paket dan peserta sesi susulan mengikuti sesi regulernya.</p>}
          </div>
        ) : (
        <div>
          <span className="label">Kelas peserta (tingkat {p?.tingkat})</span>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-2">
            {kelasCocok.map((k) => (
              <label
                key={k.id}
                className={`flex items-center gap-3 rounded-xl border-2 p-3 ${grupTerpilih !== undefined && k.grupId !== grupTerpilih ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${pilih.includes(k.id) ? 'border-navy bg-navy-light' : 'border-slate-200'}`}
              >
                <input
                  type="checkbox"
                  disabled={grupTerpilih !== undefined && k.grupId !== grupTerpilih}
                  className="h-4 w-4 accent-navy"
                  checked={pilih.includes(k.id)}
                  onChange={(e) => setPilih((x) => (e.target.checked ? [...x, k.id] : x.filter((y) => y !== k.id)))}
                />
                <span className="font-semibold">{k.nama}</span>
                <span className="ml-auto text-xs text-slate-500">{k.jumlah} siswa</span>
              </label>
            ))}
            {!kelasCocok.length && <p className="text-sm text-slate-500">Tidak ada kelas tingkat ini di grup Anda.</p>}
          </div>
        </div>
        )}
        <PilihPengawas guru={guru} pilih={pengawas} onUbah={setPengawas} />
        {/* Peringatan Draf sudah tampil di bawah pilihan paket. */}
        <PeringatanBentrok daftar={peringatan.filter((x) => !x.startsWith('Paket masih Draf'))} status />
        {galat && <p className="rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{galat}</p>}
        {berhasil && <p className="rounded-lg bg-emerald-50 p-2.5 text-sm text-emerald-800">{berhasil}</p>}
        <div className="flex flex-wrap gap-2">
          <button className="btn-primer" onClick={simpan} disabled={proses || !pilih.length}>
            {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {ubah ? 'Simpan perubahan' : 'Simpan sesi'}
          </button>
          {ubah && (
            <Link href={`/admin/sesi/${ubah.sesiId}`} className="btn-garis">
              <ArrowLeft className="h-4 w-4" /> Kembali ke Pantau
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
