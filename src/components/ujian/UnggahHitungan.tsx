'use client';

import { AlertTriangle, Camera, Clock, Eye, FileText, FileUp, Image as IkonGambar, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { JEDA_SINKRON_JAUH, jedaAcak, ulangiDenganJeda } from '@/lib/jeda';
import { formatSisa, jamServerSekarang, sinkronJam } from '@/lib/jamServer';
import { bolehKeluarTanpaFoto } from '@/lib/unggahFoto';

type Lampiran = { id: number; namaAsli: string; mime: string; ukuran: number; createdAt: string };
type DataUnggah =
  | { perlu: false; serverNow: string }
  | {
      perlu: true;
      status: 'BELUM_SELESAI' | 'TERBUKA' | 'DITUTUP';
      bolehUnggah: boolean;
      batas: string;
      menit: number;
      maksByte: number;
      lampiran: Lampiran[];
      serverNow: string;
    };
type Progres = { nama: string; persen: number; ke: number; dari: number };

const PESAN_DITUTUP = 'Waktu unggah lembar hitungan sudah habis. Hubungi pengawas di ruangan.';
const TIPE_DITERIMA = ['image/png', 'image/jpeg', 'image/heic', 'image/heif', 'application/pdf'];

const ukuranTeks = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Unggah satu file lewat XHR agar progres unggah bisa ditampilkan (fetch tidak memberi progres unggah). */
function kirimFile(url: string, file: File, onProgres: (persen: number) => void) {
  return new Promise<{ ok: boolean; status: number; data: { pesan?: string; serverNow?: string } }>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgres(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, data: xhr.response ?? {} });
    xhr.onerror = () => resolve({ ok: false, status: 0, data: { pesan: 'Koneksi terputus. Periksa jaringan lalu coba lagi.' } });
    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
}

/**
 * Unggah foto/PDF lembar hitungan setelah ujian dikumpulkan (Jo #2).
 * Semua aturan (jendela waktu, format, ukuran) diputuskan server; komponen ini hanya menampilkan dan memeriksa awal.
 * Tidak merender apa pun bila paket tidak punya soal hitungan; `onTampil` memberi tahu pemanggil apakah panelnya tampil.
 * `onBolehKeluar` (Saran #5) memberi tahu pemanggil apakah siswa boleh kembali ke beranda; selalu dipanggil ulang saat berubah.
 */
export function UnggahHitungan({
  sesiId,
  onTampil,
  onBolehKeluar,
}: {
  sesiId: number;
  onTampil?: (tampil: boolean) => void;
  onBolehKeluar?: (boleh: boolean) => void;
}) {
  const baseApi = `/api/ujian/${sesiId}/lampiran`;
  const [data, setData] = useState<DataUnggah | null>(null);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [progres, setProgres] = useState<Progres | null>(null);
  const [hapusId, setHapusId] = useState<number | null>(null);
  const [menghapus, setMenghapus] = useState(false);
  const [now, setNow] = useState(() => jamServerSekarang());
  const inputKamera = useRef<HTMLInputElement>(null);
  const inputFile = useRef<HTMLInputElement>(null);

  const muat = useCallback(async () => {
    try {
      const t0 = performance.now();
      const r = await fetch(baseApi, { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) return setGalatMuat(j.pesan ?? 'Gagal memuat data unggah.');
      sinkronJam(j.serverNow, performance.now() - t0);
      setNow(jamServerSekarang());
      setGalatMuat(null);
      setData(j);
      onTampil?.(j.perlu);
    } catch {
      setGalatMuat('Gagal memuat data unggah. Periksa koneksi.');
    }
  }, [baseApi, onTampil]);

  useEffect(() => {
    muat();
  }, [muat]);

  const terbuka = !!data?.perlu && data.status === 'TERBUKA';
  const batasMs = data?.perlu ? Date.parse(data.batas) : 0;
  const boleh = !data?.perlu || bolehKeluarTanpaFoto({ perlu: true, status: data.status, jumlahLampiran: data.lampiran.length, sekarang: now, batas: batasMs });
  useEffect(() => {
    if (data) onBolehKeluar?.(boleh);
  }, [data, boleh, onBolehKeluar]);

  // Batas unggah mengikuti jam selesai sesi, yang bisa diubah admin (Raka #10): selama jendela terbuka, ambil keadaan terbaru tiap 50-70 detik.
  useEffect(() => {
    if (!terbuka) return;
    return ulangiDenganJeda(
      () => (document.visibilityState === 'visible' ? muat() : undefined),
      () => jedaAcak(JEDA_SINKRON_JAUH),
    );
  }, [terbuka, muat]);

  // Hitung mundur memakai jam server tersinkron; saat batas lewat, minta keadaan terbaru dari server.
  useEffect(() => {
    if (!terbuka) return;
    const id = setInterval(() => {
      const t = jamServerSekarang();
      setNow(t);
      if (t >= batasMs) {
        clearInterval(id);
        muat();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [terbuka, batasMs, muat]);

  async function unggah(daftar: FileList | null) {
    if (!daftar?.length || !data?.perlu) return;
    setGalat(null);
    // Saran #6: tidak ada batas jumlah file; setiap file diperiksa ukuran dan formatnya di sini, lalu di server.
    const files = Array.from(daftar);
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f.size > data.maksByte) {
        setGalat(`${f.name}: ukuran file maksimal 10 MB.`);
        continue;
      }
      if (f.type && !TIPE_DITERIMA.includes(f.type)) {
        setGalat(`${f.name}: format file harus PNG, JPG, HEIC, atau PDF.`);
        continue;
      }
      setProgres({ nama: f.name, persen: 0, ke: i + 1, dari: files.length });
      const r = await kirimFile(baseApi, f, (persen) => setProgres((p) => (p ? { ...p, persen } : p)));
      if (!r.ok) {
        setGalat(r.data.pesan ?? 'Gagal mengunggah file.');
        if (r.status === 409 || r.status === 401) break;
      }
    }
    setProgres(null);
    await muat();
  }

  async function hapus(id: number) {
    setMenghapus(true);
    setGalat(null);
    try {
      const r = await fetch(`${baseApi}/${id}`, { method: 'DELETE' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setGalat(j.pesan ?? 'Gagal menghapus file.');
    } catch {
      setGalat('Koneksi terputus. Periksa jaringan lalu coba lagi.');
    } finally {
      setMenghapus(false);
      setHapusId(null);
      await muat();
    }
  }

  if (!data) {
    return galatMuat ? (
      <div className="kartu flex flex-wrap items-center gap-2 p-4 text-left text-sm text-rose-700">
        <AlertTriangle className="h-4 w-4 shrink-0" /> <span className="flex-1">{galatMuat}</span>
        <button className="btn-garis btn-kecil min-h-[40px]" onClick={muat}>
          <RefreshCw className="h-3.5 w-3.5" /> Coba lagi
        </button>
      </div>
    ) : null;
  }
  if (!data.perlu) return null;

  const sibuk = !!progres || menghapus;
  const tertutup = data.status === 'DITUTUP' || (terbuka && now >= batasMs);

  return (
    <section className="kartu p-4 text-left" aria-label="Unggah lembar hitungan">
      <h2 className="flex items-center gap-2 text-base font-bold">
        <FileUp className="h-5 w-5 text-navy dark:text-blue-300" /> Unggah lembar hitungan
      </h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
        Foto atau pindai langkah hitungan yang kamu kerjakan di kertas.
      </p>

      {data.status === 'BELUM_SELESAI' && (
        <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          Unggah lembar hitungan tersedia setelah ujian dikumpulkan.
        </p>
      )}

      {tertutup && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {PESAN_DITUTUP}
        </p>
      )}

      {terbuka && !tertutup && (
        <>
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-navy-light p-3 text-sm text-navy dark:bg-slate-800 dark:text-blue-200">
            <Clock className="h-4 w-4 shrink-0" /> Sisa waktu unggah
            <strong className="angka ml-auto font-mono text-base">{formatSisa(batasMs - now)}</strong>
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button className="btn-primer px-2" disabled={sibuk} onClick={() => inputKamera.current?.click()}>
              <Camera className="h-4 w-4" /> Ambil foto
            </button>
            <button className="btn-garis px-2" disabled={sibuk} onClick={() => inputFile.current?.click()}>
              <FileUp className="h-4 w-4" /> Pilih file
            </button>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Format: PNG, JPG, HEIC, atau PDF. Maks. 10 MB per file.</p>
          <input
            ref={inputKamera}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              unggah(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={inputFile}
            type="file"
            accept="image/png,image/jpeg,image/heic,image/heif,application/pdf,.png,.jpg,.jpeg,.heic,.heif,.pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              unggah(e.target.files);
              e.target.value = '';
            }}
          />
        </>
      )}

      {progres && (
        <div className="mt-3" aria-live="polite">
          <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            <span className="min-w-0 flex-1 truncate">
              Mengunggah {progres.dari > 1 ? `${progres.ke}/${progres.dari} ` : ''}
              {progres.nama}
            </span>
            <span className="angka">{progres.persen}%</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700">
            <div className="h-1.5 rounded-full bg-navy transition-[width] dark:bg-blue-400" style={{ width: `${progres.persen}%` }} />
          </div>
        </div>
      )}

      {galat && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {galat}
        </p>
      )}

      {data.lampiran.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
          {data.lampiran.map((l) => (
            <li key={l.id} className="flex items-center gap-2 p-2 pl-3">
              {l.mime === 'application/pdf' ? <FileText className="h-5 w-5 shrink-0 text-rose-600" /> : <IkonGambar className="h-5 w-5 shrink-0 text-navy dark:text-blue-300" />}
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{l.namaAsli}</div>
                <div className="angka text-xs text-slate-500 dark:text-slate-400">{ukuranTeks(l.ukuran)}</div>
              </div>
              {hapusId === l.id ? (
                <>
                  <button className="btn-garis btn-kecil min-h-[40px]" disabled={menghapus} onClick={() => setHapusId(null)}>
                    Batal
                  </button>
                  <button className="btn-bahaya btn-kecil min-h-[40px]" disabled={menghapus} onClick={() => hapus(l.id)}>
                    {menghapus ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Hapus
                  </button>
                </>
              ) : (
                <>
                  <a href={`${baseApi}/${l.id}`} target="_blank" rel="noopener noreferrer" className="btn-garis btn-kecil min-h-[40px]" aria-label={`Lihat ${l.namaAsli}`}>
                    <Eye className="h-3.5 w-3.5" /> Lihat
                  </a>
                  {terbuka && !tertutup && (
                    <button className="btn-garis btn-kecil min-h-[40px] min-w-[40px] px-2" disabled={sibuk} onClick={() => setHapusId(l.id)} aria-label={`Hapus ${l.namaAsli}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {terbuka && !tertutup && data.lampiran.length === 0 && !progres && (
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Belum ada file yang diunggah.</p>
      )}
    </section>
  );
}
