'use client';

import { Loader2, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import { kirimJson } from '@/components/kirimData';
import { PANJANG_JUDUL_LOGIN, rapikanJudulLogin } from '@/lib/judulLogin';
import { AMBANG_PELANGGARAN_BERAT } from '@/lib/kunciLayar';
import { pengaturanBerubah, type IsianPengaturan } from '@/lib/pengaturanBerubah';
import { DURASI_UNGGAH_MAKS, DURASI_UNGGAH_MIN } from '@/lib/unggahFoto';

/**
 * Semua setelan global dalam satu kartu dengan satu tombol Simpan. Batas isian diperiksa browser sebelum dikirim dan hanya isian yang
 * berubah yang dikirim, karena server menyimpan isian satu per satu: isian yang salah tidak boleh membuat sebagian sudah tersimpan.
 */
export function FormPengaturan({ awal }: { awal: IsianPengaturan }) {
  const router = useRouter();
  const [tersimpan, setTersimpan] = useState(awal);
  const [isian, setIsian] = useState({ ...awal, toleransiEditMenit: String(awal.toleransiEditMenit), durasiUnggahFotoMenit: String(awal.durasiUnggahFotoMenit) });
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState<{ teks: string; galat: boolean } | null>(null);

  const berubah = pengaturanBerubah(tersimpan, {
    ...isian,
    toleransiEditMenit: Number(isian.toleransiEditMenit),
    durasiUnggahFotoMenit: Number(isian.durasiUnggahFotoMenit),
    judulLogin: rapikanJudulLogin(isian.judulLogin) ?? '',
  });

  function ubah(isi: Partial<typeof isian>) {
    setIsian((i) => ({ ...i, ...isi }));
    setPesan(null);
  }

  async function simpan(e: FormEvent) {
    e.preventDefault();
    setProses(true);
    setPesan(null);
    const r = await kirimJson<{ peringatan?: string | null }>('/api/admin/pengaturan', 'POST', berubah);
    setProses(false);
    if (!r.ok) return setPesan({ teks: r.pesan, galat: true });
    setTersimpan((t) => ({ ...t, ...berubah }));
    // WAKTU-05: tetap disimpan, tetapi sesi yang toleransi kumpulnya tidak melebihi toleransi edit baru disebutkan.
    setPesan({ teks: ['Pengaturan disimpan dan langsung berlaku.', r.isi.peringatan].filter(Boolean).join(' '), galat: false });
    router.refresh();
  }

  return (
    <form className="kartu flex flex-col p-5 pt-1.5" aria-label="Setelan global" onSubmit={simpan}>
      <fieldset disabled={proses} className="divide-y divide-slate-100">
        <Baris id="toleransi-edit" label="Toleransi edit" ket="setelah jam selesai">
          <IsianMenit id="toleransi-edit" min={0} max={30} nilai={isian.toleransiEditMenit} onUbah={(toleransiEditMenit) => ubah({ toleransiEditMenit })} />
        </Baris>
        <Baris id="durasi-unggah" label="Unggah foto hitungan" ket="setelah jam selesai">
          <IsianMenit
            id="durasi-unggah"
            min={DURASI_UNGGAH_MIN}
            max={DURASI_UNGGAH_MAKS}
            nilai={isian.durasiUnggahFotoMenit}
            onUbah={(durasiUnggahFotoMenit) => ubah({ durasiUnggahFotoMenit })}
          />
        </Baris>
        <Baris id="suara-sirine" label={`Sirine pelanggaran ke-${AMBANG_PELANGGARAN_BERAT}`} ket="dan seterusnya">
          <Sakelar id="suara-sirine" aktif={isian.suaraSirine} onUbah={(suaraSirine) => ubah({ suaraSirine })} />
        </Baris>
        <Baris id="ganti-password" label="Ganti password">
          <Sakelar id="ganti-password" aktif={isian.gantiPasswordAktif} onUbah={(gantiPasswordAktif) => ubah({ gantiPasswordAktif })} />
        </Baris>
        <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4">
          <label htmlFor="judul-login" className="shrink-0 text-sm font-semibold">
            Judul login
          </label>
          <input
            id="judul-login"
            className="input"
            required
            pattern=".*\S.*"
            title="Judul login tidak boleh kosong"
            maxLength={PANJANG_JUDUL_LOGIN}
            value={isian.judulLogin}
            onChange={(e) => ubah({ judulLogin: e.target.value })}
          />
        </div>
      </fieldset>
      <div className="mt-auto flex flex-wrap items-center justify-end gap-3 pt-3">
        <p role="status" className={`min-w-0 flex-1 rounded-lg text-sm ${pesan ? `p-2.5 ${pesan.galat ? 'bg-rose-50 text-rose-700' : 'bg-navy-light text-navy'}` : ''}`}>
          {pesan?.teks}
        </p>
        <button className="btn-primer" disabled={proses || Object.keys(berubah).length === 0}>
          {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan
        </button>
      </div>
    </form>
  );
}

/** Satu baris setelan: nama di kiri, isian di kanan. */
function Baris({ id, label, ket, children }: { id: string; label: string; ket?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[68px] items-center justify-between gap-4 py-3">
      <label htmlFor={id} className="text-sm font-semibold">
        {label} {ket && <span className="font-normal text-slate-500">{ket}</span>}
      </label>
      {children}
    </div>
  );
}

function IsianMenit({ id, min, max, nilai, onUbah }: { id: string; min: number; max: number; nilai: string; onUbah: (nilai: string) => void }) {
  return (
    <span className="flex shrink-0 items-center gap-2 text-sm text-slate-600">
      <input id={id} type="number" className="input angka w-20 text-center" required min={min} max={max} step={1} value={nilai} onChange={(e) => onUbah(e.target.value)} />
      menit
    </span>
  );
}

function Sakelar({ id, aktif, onUbah }: { id: string; aktif: boolean; onUbah: (aktif: boolean) => void }) {
  return (
    <input
      id={id}
      type="checkbox"
      role="switch"
      checked={aktif}
      onChange={(e) => onUbah(e.target.checked)}
      className="relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-slate-300 transition-colors before:absolute before:left-1 before:top-1 before:h-5 before:w-5 before:rounded-full before:bg-white before:shadow before:transition-transform checked:bg-navy checked:before:translate-x-5"
    />
  );
}
