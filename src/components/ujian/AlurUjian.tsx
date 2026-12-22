'use client';

import { AlertTriangle, ArrowLeft, Calculator, CheckCircle2, Clock, KeyRound, Loader2, Lock, Play, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Lambang } from '@/components/Logo';
import { jam } from '@/lib/format';
import { formatSisa, jamServerSekarang, sinkronJam } from '@/lib/jamServer';
import {
  JEDA_BUKA_SOAL,
  JEDA_PERTAMA_BELUM_MULAI,
  JEDA_SINKRON_BELUM_MULAI,
  JEDA_SINKRON_RUANG_TUNGGU,
  JEDA_ULANG_BELUM_MULAI,
  jedaAcak,
  type RentangJeda,
  rentangSinkronMenunggu,
  ulangiDenganJeda,
} from '@/lib/jeda';
import { bukaIzinSuara } from '@/lib/sirine';
import { PESAN_WAJIB_UNGGAH } from '@/lib/unggahFoto';
import { Identitas, LayarUjian } from './LayarUjian';
import { INSTRUKSI_HITUNGAN, JawabanSiswa, SoalSiswa } from './tipe';
import { UnggahHitungan } from './UnggahHitungan';

type Data = {
  serverNow: string;
  fase: string;
  langkah: 'BELUM_MULAI' | 'TOKEN' | 'MENUNGGU' | 'KONFIRMASI' | 'KERJAKAN' | 'SELESAI' | 'TERTUTUP' | 'BELUM_FINAL';
  waktu: { mulai: string; selesai: string; batasEdit: string; batasKumpul: string; bukaMasuk: string };
  identitas: Identitas;
  pesertaId: number;
  jamKumpul: string | null;
  pelanggaran: number;
  terkunciSampai: string | null;
  suaraSirine: boolean;
  tokenTerkunciSampai: string | null;
  jumlahSoal?: number;
  adaHitungan: boolean;
  toleransi: { edit: number; kumpul: number; masukAwal: number };
  soal?: SoalSiswa[];
  jawaban?: Record<string, JawabanSiswa>;
};

export function AlurUjian({ sesiId }: { sesiId: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [loginHabis, setLoginHabis] = useState(false);
  // WAKTU-05: "Saya siap" di ruang tunggu harus bertahan bila sinkron ulang membuat langkah berganti MENUNGGU →
  // KONFIRMASI (jam perangkat tertinggal dari server), karena komponen Konfirmasi dipasang ulang dengan key lain.
  const siapRef = useRef(false);
  // Sinkron berkala dan pemuatan setelah tombol bisa berjalan bersamaan; respons yang lebih tua dari yang sudah ditampilkan diabaikan,
  // supaya jadwal yang baru diubah admin tidak tertimpa jadwal lama (Raka #10).
  const nomorMuat = useRef(0);
  const nomorTampil = useRef(0);
  // Susunan langkah SELESAI mengikuti panel unggah yang benar-benar tampil: server tidak mengirim `adaHitungan` di
  // langkah itu, jadi setelah halaman dimuat ulang nilainya selalu false.
  const [panelUnggah, setPanelUnggah] = useState(false);
  // Saran #5: siswa tidak boleh kembali ke beranda sebelum ada foto selama jendela unggah masih terbuka (aturan di `bolehKeluarTanpaFoto`).
  const [bolehKeluar, setBolehKeluar] = useState(true);
  const tahanKeluar = data?.langkah === 'SELESAI' && !bolehKeluar;
  // Saran #5: tutup atau muat ulang tab juga ditahan selama belum boleh keluar; teks pesannya ditentukan browser.
  useEffect(() => {
    if (!tahanKeluar) return;
    const cegahKeluar = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', cegahKeluar);
    return () => window.removeEventListener('beforeunload', cegahKeluar);
  }, [tahanKeluar]);

  /** Muat ulang state dari server. Hasilnya `true` bila berhasil, supaya pemanggil (mis. ruang tunggu) bisa mencoba lagi. */
  const muat = useCallback(async (): Promise<boolean> => {
    const nomor = ++nomorMuat.current;
    try {
      const t0 = performance.now();
      const r = await fetch(`/api/ujian/${sesiId}`, { cache: 'no-store' });
      const j = await r.json();
      if (r.status === 401) {
        setLoginHabis(true);
        return false;
      }
      if (nomor < nomorTampil.current) return r.ok;
      nomorTampil.current = nomor;
      if (!r.ok) {
        setGalat(j.pesan ?? 'Gagal memuat ujian.');
        // Sesi dihapus atau siswa dilepas dari sesi (Raka #11): tampilkan pesannya, bukan layar lama.
        if (r.status === 404) setData(null);
        return false;
      }
      sinkronJam(j.serverNow, performance.now() - t0);
      setGalat(null);
      setData(j);
      return true;
    } catch {
      setGalat('Tidak dapat terhubung ke server. Periksa koneksi lalu muat ulang halaman.');
      return false;
    }
  }, [sesiId]);

  useEffect(() => {
    muat();
  }, [muat]);

  if (loginHabis) return <LoginBerakhir />;
  if (galat && !data)
    return (
      <Bingkai>
        <p className="text-rose-700">{galat}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-primer" onClick={muat}>
            Coba lagi
          </button>
          <Link href="/ujian" className="btn-garis">
            <ArrowLeft className="h-4 w-4" /> Kembali ke beranda
          </Link>
        </div>
      </Bingkai>
    );
  if (!data)
    return (
      <div className="flex min-h-dvh items-center justify-center text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Memuat ujian…
      </div>
    );

  switch (data.langkah) {
    case 'BELUM_MULAI':
      return <BelumMulai data={data} onMulai={muat} />;
    case 'TOKEN':
      return <MasukkanToken data={data} sesiId={sesiId} onBerhasil={muat} />;
    case 'MENUNGGU':
      return <Konfirmasi key="menunggu" data={data} sesiId={sesiId} onMulai={muat} siapRef={siapRef} menunggu />;
    case 'KONFIRMASI':
      return <Konfirmasi key="konfirmasi" data={data} sesiId={sesiId} onMulai={muat} siapRef={siapRef} />;
    case 'KERJAKAN':
      return (
        <LayarUjian
          sesiId={sesiId}
          pesertaId={data.pesertaId}
          identitas={data.identitas}
          waktuAwal={data.waktu}
          soal={data.soal ?? []}
          jawabanAwal={data.jawaban ?? {}}
          pelanggaranAwal={data.pelanggaran}
          terkunciSampaiAwal={data.terkunciSampai}
          suaraSirine={data.suaraSirine}
          onSelesai={(jamKumpul) => {
            // Saran #4: kumpul yang masih tertahan (jamKumpul null) harus tetap tersimpan di penyimpanan browser sampai terkirim.
            if (jamKumpul) {
              try {
                localStorage.removeItem(`ujian-antrean-${data.pesertaId}`);
              } catch {}
            }
            setData({ ...data, langkah: 'SELESAI', jamKumpul });
          }}
          onLoginHabis={() => setLoginHabis(true)}
          onMuatUlang={muat}
        />
      );
    case 'SELESAI': {
      const duaKolom = data.adaHitungan || panelUnggah;
      return (
        <Bingkai lebar={duaKolom}>
          <div className={`text-center ${duaKolom ? DUA_KOLOM : ''}`}>
            <div>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h1 className="mt-4 text-2xl font-bold">{data.jamKumpul ? 'Jawaban telah terkirim' : 'Jawaban disimpan'}</h1>
              <p className="mt-1 text-slate-600">
                {data.identitas.mapel} · {data.identitas.kelas}
              </p>
              {data.jamKumpul ? (
                <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                  Waktu kumpul: <strong className="angka font-mono text-slate-900">{jam(data.jamKumpul, true)} WIB</strong>
                </p>
              ) : (
                <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">Jawaban dikumpulkan dan akan dikirim saat koneksi kembali.</p>
              )}
            </div>
            {/* Jo #2: unggah foto/PDF lembar hitungan setelah selesai; tidak tampil bila paket tanpa soal hitungan. */}
            <div className={`mt-4 text-left ${duaKolom ? 'lg:row-span-2 lg:mt-0 lg:[&>*]:h-full' : ''}`}>
              <UnggahHitungan sesiId={sesiId} onTampil={setPanelUnggah} onBolehKeluar={setBolehKeluar} />
            </div>
            <div>
              <p className="mt-3 text-xs text-slate-500">Nilai tidak ditampilkan kepada siswa. Terima kasih telah mengerjakan dengan jujur.</p>
              {!bolehKeluar && (
                <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-left text-sm font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200" role="alert">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {PESAN_WAJIB_UNGGAH}
                </p>
              )}
              <Link href="/ujian" className="btn-primer mt-6 w-full" onClick={(e) => !bolehKeluar && e.preventDefault()}>
                <ArrowLeft className="h-4 w-4" /> Kembali ke beranda
              </Link>
            </div>
          </div>
        </Bingkai>
      );
    }
    case 'BELUM_FINAL':
      return (
        <Bingkai>
          <Lock className="h-8 w-8 text-amber-600" />
          <h1 className="mt-3 text-xl font-bold">Ujian belum dapat dimulai</h1>
          <p className="mt-1 text-slate-600">Paket soal untuk sesi ini belum siap. Mohon tunggu arahan pengawas.</p>
          <button className="btn-garis mt-5" onClick={muat}>
            Periksa lagi
          </button>
        </Bingkai>
      );
    default:
      return <Tertutup data={data} onMuat={muat} />;
  }
}

/** Ujian tertutup bagi siswa ini. Selama sesinya belum lewat batas kumpul, admin masih bisa memperpanjang jam selesai (Raka #10), jadi state disinkron berkala. */
function Tertutup({ data, onMuat }: { data: Data; onMuat: () => Promise<boolean> }) {
  useSinkronSelamaMenunggu(data.fase !== 'DITUTUP', onMuat, data.waktu.batasKumpul, JEDA_SINKRON_RUANG_TUNGGU);
  return (
        <Bingkai>
          <Lock className="h-8 w-8 text-slate-500" />
          <h1 className="mt-3 text-xl font-bold">Ujian telah ditutup</h1>
          <p className="mt-1 text-slate-600">Waktu ujian sudah berakhir dan ujian ini tidak dapat diakses lagi. Bila Anda belum mengikuti ujian, hubungi admin untuk ujian susulan.</p>
          <Link href="/ujian" className="btn-primer mt-5">
            <ArrowLeft className="h-4 w-4" /> Kembali ke beranda
          </Link>
        </Bingkai>
  );
}

/** Susunan dua kolom di dalam `Bingkai lebar`. Hanya berlaku di laptop; di HP isinya tetap berurutan ke bawah. */
const DUA_KOLOM = 'lg:grid lg:grid-cols-2 lg:gap-x-8';

/**
 * Letak bagian-bagian langkah konfirmasi di laptop, ditulis per baris (kiri kanan), supaya kedua kolom sama tinggi.
 * Di HP letak ini tidak berlaku: urutannya identitas, tata tertib, catatan hitungan, galat, hitung mundur, tombol.
 */
const LETAK_KONFIRMASI = {
  tunggu: "lg:grid-rows-[auto_auto_auto_1fr] lg:[grid-template-areas:'identitas_tatib'_'mundur_catatan'_'mundur_galat'_'mundur_tombol']",
  hitungan: "lg:[grid-template-areas:'identitas_tatib'_'catatan_galat'_'catatan_tombol']",
  biasa: "lg:[grid-template-areas:'identitas_tatib'_'identitas_galat'_'identitas_tombol']",
};

/** `lebar`: di laptop kartunya selebar beranda, untuk langkah yang isinya cukup dibagi dua kolom. Pesan pendek tetap sempit. */
function Bingkai({ children, lebar = false }: { children: React.ReactNode; lebar?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <header className="corak-kawung py-3">
        <div className="mx-auto flex max-w-7xl items-center gap-2.5 px-4">
          <Lambang className="h-8 w-8" />
          <span className="font-heading text-sm font-bold text-white">Ujian Online Siswa</span>
        </div>
      </header>
      <main className={`mx-auto w-full max-w-xl flex-1 px-4 py-6 ${lebar ? 'lg:max-w-7xl' : ''}`}>
        <div className="kartu p-5 sm:p-6" data-masuk>
          {children}
        </div>
      </main>
    </div>
  );
}

function KartuIdentitas({ d }: { d: Data }) {
  const i = d.identitas;
  const baris: [string, string][] = [
    ['Nama', i.nama],
    ['No. Urut', String(i.noUrut)],
    ['Kelas', i.kelas],
    [i.nisn ? 'NISN' : 'NIS', i.nisn ?? i.nis],
    ['Mata pelajaran', `${i.mapel} (${i.jenisUjian}${i.tipeSesi === 'SUSULAN' ? ', Susulan' : ''})`],
    ['Waktu', `${jam(d.waktu.mulai)} – ${jam(d.waktu.selesai)} WIB`],
  ];
  return (
    <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 lg:flex lg:flex-1 lg:flex-col">
      {baris.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 px-3 py-2.5 text-sm lg:flex-1 lg:items-center">
          <dt className="text-slate-500">{k}</dt>
          <dd className="text-right font-semibold text-slate-900">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * WAKTU-01: selama `aktif`, sinkron ulang state dan jam server lewat `sinkron` (= `muat`) saat halaman kembali terlihat,
 * dan berkala dengan jeda acak `rentang` bila jam tujuan tinggal ≤ `SINKRON_BERKALA_SEBELUM_MS`. Layar HP yang mati atau
 * tab di latar belakang membuat timer melambat (dan di sebagian perangkat `performance.now()` ikut berhenti saat tidur),
 * sehingga tanpa ini hitung mundur bisa tertinggal dari jam server.
 */
function useSinkronSelamaMenunggu(aktif: boolean, sinkron: () => Promise<boolean>, tujuanIso: string, rentang: RentangJeda) {
  useEffect(() => {
    if (!aktif) return;
    const tujuan = Date.parse(tujuanIso);
    const saatTerlihat = () => {
      if (document.visibilityState === 'visible') void sinkron();
    };
    document.addEventListener('visibilitychange', saatTerlihat);
    const berhenti = ulangiDenganJeda(
      () => {
        if (document.visibilityState !== 'visible') return;
        return sinkron();
      },
      () => jedaAcak(rentangSinkronMenunggu(tujuan - jamServerSekarang(), rentang)),
    );
    return () => {
      berhenti();
      document.removeEventListener('visibilitychange', saatTerlihat);
    };
  }, [aktif, sinkron, tujuanIso, rentang]);
}

type SentinelLayar = { released?: boolean; release: () => Promise<void> };
type NavigatorWakeLock = Navigator & { wakeLock?: { request: (jenis: 'screen') => Promise<SentinelLayar> } };

/**
 * AMAN-09: layar tetap menyala selama `aktif` (ruang tunggu setelah "Saya siap"), diminta ulang saat halaman kembali
 * terlihat karena browser melepasnya saat tab disembunyikan. Diam saja bila Wake Lock tidak didukung atau ditolak.
 * Versi kecil dari kunci layar di `LayarUjian.tsx`, yang tidak diekspor.
 */
function useLayarMenyala(aktif: boolean) {
  useEffect(() => {
    if (!aktif) return;
    let batal = false;
    let sentinel: SentinelLayar | null = null;
    const minta = async () => {
      const nav = navigator as NavigatorWakeLock;
      if (!nav.wakeLock || document.visibilityState !== 'visible') return;
      if (sentinel && !sentinel.released) return;
      try {
        const s = await nav.wakeLock.request('screen');
        // Komponen sudah dilepas selagi permintaan berjalan: lepaskan lagi agar layar tidak tertahan menyala.
        if (batal) s.release().catch(() => undefined);
        else sentinel = s;
      } catch {
        /* tidak didukung, bukan konteks aman, atau ditolak (mis. hemat baterai) */
      }
    };
    void minta();
    const saatTerlihat = () => {
      if (document.visibilityState === 'visible') void minta();
    };
    document.addEventListener('visibilitychange', saatTerlihat);
    return () => {
      batal = true;
      document.removeEventListener('visibilitychange', saatTerlihat);
      sentinel?.release().catch(() => undefined);
      sentinel = null;
    };
  }, [aktif]);
}

function BelumMulai({ data, onMulai }: { data: Data; onMulai: () => Promise<boolean> }) {
  const [sisa, setSisa] = useState(() => Date.parse(data.waktu.bukaMasuk) - jamServerSekarang());
  const habis = sisa <= 0;
  useEffect(() => {
    const id = setInterval(() => setSisa(Date.parse(data.waktu.bukaMasuk) - jamServerSekarang()), 250);
    return () => clearInterval(id);
  }, [data.waktu.bukaMasuk]);

  // Hitung mundur habis: tanya server berulang (±2 detik, acak) sampai langkah berubah dan komponen ini dilepas.
  // Dulu hanya sekali, sehingga layar tertahan di 00:00 bila jam perangkat sedikit lebih cepat dari server dan GET itu
  // masih menjawab BELUM_MULAI. Setiap GET juga menyinkronkan jam, jadi hitung mundur bisa naik lagi bila perlu.
  useEffect(() => {
    if (!habis) return;
    return ulangiDenganJeda(onMulai, (ke) => jedaAcak(ke === 0 ? JEDA_PERTAMA_BELUM_MULAI : JEDA_ULANG_BELUM_MULAI));
  }, [habis, onMulai]);
  useSinkronSelamaMenunggu(!habis, onMulai, data.waktu.bukaMasuk, JEDA_SINKRON_BELUM_MULAI);
  const adaRuangTunggu = data.toleransi.masukAwal > 0;
  return (
    <Bingkai lebar>
      <div className={DUA_KOLOM}>
        <div className="lg:flex lg:flex-col">
          <div>
            <span className="lencana bg-amber-100 text-amber-800">Belum dimulai</span>
            <h1 className="mt-2 text-xl font-bold">{data.identitas.mapel}</h1>
          </div>
          <div className="my-6 rounded-2xl bg-navy p-6 text-center text-white lg:mb-0 lg:mt-4 lg:flex lg:flex-1 lg:flex-col lg:justify-center">
            <p className="text-sm text-blue-200">{adaRuangTunggu ? 'Ruang ujian dibuka dalam' : 'Ujian dimulai dalam'}</p>
            <p className="angka mt-1 font-mono text-5xl font-bold">{formatSisa(sisa)}</p>
            <p className="mt-2 text-sm text-emas">Ujian dimulai pukul {jam(data.waktu.mulai)} WIB</p>
          </div>
        </div>
        <div>
          <KartuIdentitas d={data} />
          <button className="btn-primer mt-5 w-full" disabled>
            <Lock className="h-4 w-4" /> Masuk ujian
          </button>
          <p className="mt-2 text-center text-xs text-slate-500">
            {adaRuangTunggu ? `Anda dapat memasukkan token ${data.toleransi.masukAwal} menit sebelum ujian dimulai (mengikuti jam server).` : 'Tombol aktif otomatis saat jam mulai (mengikuti jam server).'}
          </p>
        </div>
      </div>
    </Bingkai>
  );
}

function MasukkanToken({ data, sesiId, onBerhasil }: { data: Data; sesiId: number; onBerhasil: () => void }) {
  const [token, setToken] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  /** Akhir kunci token dalam jam server (ms) setelah terlalu banyak percobaan salah (Jo #6). */
  const [kunciSampai, setKunciSampai] = useState<number | null>(() => (data.tokenTerkunciSampai ? Date.parse(data.tokenTerkunciSampai) : null));
  const [now, setNow] = useState(() => jamServerSekarang());
  const terkunci = kunciSampai != null && kunciSampai > now;

  useEffect(() => {
    if (kunciSampai == null) return;
    const id = setInterval(() => {
      const t = jamServerSekarang();
      setNow(t);
      if (t >= kunciSampai) {
        setKunciSampai(null);
        setGalat(null);
      }
    }, 250);
    return () => clearInterval(id);
  }, [kunciSampai]);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (terkunci) return;
    setProses(true);
    setGalat(null);
    try {
      const r = await fetch(`/api/ujian/${sesiId}/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const j = await r.json();
      if (!r.ok) {
        // 409: langkah sudah berubah (mis. jam sesi diubah admin), jadi tampilkan langkah terbaru.
        if (r.status === 409) return onBerhasil();
        setGalat(j.pesan ?? 'Token tidak dapat diperiksa. Coba lagi.');
        if (r.status === 429 && j.tokenTerkunciSampai) {
          if (j.serverNow) sinkronJam(j.serverNow);
          setNow(jamServerSekarang());
          setKunciSampai(Date.parse(j.tokenTerkunciSampai));
        }
        return;
      }
      onBerhasil();
    } catch {
      setGalat('Tidak dapat terhubung ke server.');
    } finally {
      setProses(false);
    }
  }
  return (
    <Bingkai lebar>
      <div className={DUA_KOLOM}>
        <div>
          <div className="flex items-center gap-2 text-navy">
            <KeyRound className="h-5 w-5" />
            <span className="font-heading text-sm font-semibold">Masukkan token ujian</span>
          </div>
          <h1 className="mt-1 text-xl font-bold">{data.identitas.mapel}</h1>
          <p className="mt-1 text-sm text-slate-600">Token 6 digit diumumkan oleh pengawas di ruang ujian.</p>
          <div className="mt-5 hidden lg:block">
            <KartuIdentitas d={data} />
          </div>
        </div>
        <form onSubmit={kirim} className="mt-5 space-y-4 lg:mt-0 lg:flex lg:flex-col lg:justify-center lg:rounded-2xl lg:bg-slate-50 lg:p-8">
          <div>
            <label className="label" htmlFor="token">
              Token
            </label>
            <input
              id="token"
              className="input text-center font-mono text-2xl tracking-[0.5em]"
              value={token}
              onChange={(e) => setToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="off"
              placeholder="••••••"
              disabled={terkunci}
              required
            />
          </div>
          {galat && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700">
              {galat}
            </p>
          )}
          {terkunci && kunciSampai != null && (
            <p className="text-center text-sm text-slate-600" aria-live="polite">
              Coba lagi dalam <strong className="angka font-mono text-slate-900">{formatSisa(kunciSampai - now)}</strong>
            </p>
          )}
          <button className="btn-primer w-full" disabled={proses || terkunci || token.length !== 6}>
            {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : terkunci ? <Lock className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />} Lanjut
          </button>
          <Link href="/ujian" className="btn-garis w-full">
            Batal
          </Link>
        </form>
      </div>
    </Bingkai>
  );
}

/** Gestur pengguna: buka izin suara (AMAN-10) dan minta layar penuh (AMAN-05). */
function siapkanPerangkat() {
  bukaIzinSuara();
  const el = document.documentElement;
  if (document.fullscreenEnabled && !/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    el.requestFullscreen?.().catch(() => undefined);
  }
}

const GAGAL_MEMUAT_SOAL = 'Soal sudah dibuka dan waktu ujian berjalan, tetapi halaman soal gagal dimuat. Periksa koneksi, lalu tekan Muat ulang.';

function Konfirmasi({
  data,
  sesiId,
  onMulai,
  siapRef,
  menunggu = false,
}: {
  data: Data;
  sesiId: number;
  onMulai: () => Promise<boolean>;
  /** Penanda "Saya siap" milik AlurUjian, supaya tidak hilang saat langkah berganti MENUNGGU → KONFIRMASI. */
  siapRef: React.MutableRefObject<boolean>;
  menunggu?: boolean;
}) {
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [sisa, setSisa] = useState(() => Date.parse(data.waktu.mulai) - jamServerSekarang());
  const [siap, setSiapState] = useState(() => siapRef.current);
  const setSiap = useCallback(() => {
    siapRef.current = true;
    setSiapState(true);
  }, [siapRef]);
  // Dinaikkan oleh tombol Muat ulang agar pembukaan otomatis dicoba lagi dari awal.
  const [putaran, setPutaran] = useState(0);
  const sedangCoba = useRef(false);
  // WAKTU-05: soal hanya terbuka otomatis bila siswa sudah menekan "Saya siap" (persetujuan tata tertib, izin suara,
  // layar penuh). Bila jam mulai tiba sebelum itu, siswa menekan "Mulai mengerjakan" sendiri. Di langkah KONFIRMASI
  // (server sudah lewat jam mulai) siswa yang sudah siap di ruang tunggu langsung dibukakan soalnya.
  const waktunyaBuka = siap && (!menunggu || sisa <= 0);
  /** Pembukaan otomatis sedang berjalan (jeda acak, `/mulai`, lalu memuat halaman soal). */
  const membuka = waktunyaBuka && !galat;

  /**
   * Dipanggil setelah `/mulai` berhasil: jam masuk sudah tercatat di server dan waktu ujian berjalan, jadi halaman soal
   * dimuat ulang beberapa kali (1, 2, 4 detik) sebelum menyerah. Tanpa ini, satu GET yang gagal di jam sibuk membuat
   * siswa tertahan di ruang tunggu tanpa tombol.
   */
  const muatHalamanSoal = useCallback(async () => {
    for (let i = 0; i < 4; i++) {
      if (await onMulai()) return true;
      if (i < 3) await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
    }
    return false;
  }, [onMulai]);

  useEffect(() => {
    if (!menunggu) return;
    const id = setInterval(() => setSisa(Date.parse(data.waktu.mulai) - jamServerSekarang()), 250);
    return () => clearInterval(id);
  }, [menunggu, data.waktu.mulai]);

  useEffect(() => {
    if (!waktunyaBuka || sedangCoba.current) return;
    sedangCoba.current = true;
    let batal = false;
    let percobaan = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Tanpa gestur pengguna. Server menjawab 409 BELUM_MULAI bila jamnya belum tiba menurut server, jadi dicoba ulang.
    const bukaSoal = async () => {
      try {
        const r = await fetch(`/api/ujian/${sesiId}/mulai`, { method: 'POST' });
        const j = await r.json();
        if (batal) return;
        if (r.ok) {
          if (!(await muatHalamanSoal()) && !batal) setGalat(GAGAL_MEMUAT_SOAL);
          return;
        }
        if (r.status === 409 && j.kode === 'BELUM_MULAI' && percobaan < 15) {
          percobaan++;
          // Jadwal diambil ulang dulu: bila jam mulai diundur admin (Raka #10), hitung mundur naik lagi dan percobaan ini dibatalkan.
          await onMulai();
          if (!batal) timer = setTimeout(bukaSoal, 1000);
          return;
        }
        if (r.status === 409) await onMulai();
        if (!batal) setGalat(j.pesan ?? 'Gagal membuka soal ujian.');
      } catch {
        if (!batal) setGalat('Tidak dapat terhubung ke server.');
      }
    };
    // Jeda acak 0–5 detik agar ratusan siswa tidak menembak server pada detik yang sama. Hitung mundur tetap
    // menunjukkan jam mulai asli (00:00); selama jeda, layar menampilkan "Membuka soal…".
    timer = setTimeout(bukaSoal, jedaAcak(JEDA_BUKA_SOAL));
    return () => {
      batal = true;
      clearTimeout(timer);
      sedangCoba.current = false;
    };
  }, [waktunyaBuka, sesiId, muatHalamanSoal, putaran, onMulai]);

  // Ruang tunggu: sinkron ulang jam selama soal belum dibuka; berhenti begitu pembukaan otomatis berjalan.
  useSinkronSelamaMenunggu(menunggu && !waktunyaBuka, onMulai, data.waktu.mulai, JEDA_SINKRON_RUANG_TUNGGU);
  useLayarMenyala(siap);

  async function mulai() {
    setProses(true);
    setGalat(null);
    siapkanPerangkat();
    try {
      const r = await fetch(`/api/ujian/${sesiId}/mulai`, { method: 'POST' });
      const j = await r.json();
      if (!r.ok) {
        // Jam perangkat sedikit lebih cepat dari server: serahkan ke pembukaan otomatis, yang mencoba ulang tiap detik.
        if (r.status === 409 && j.kode === 'BELUM_MULAI') {
          setSiap();
          // Server belum lewat jam mulai (jam mulai mungkin diundur admin): ambil jadwal terbaru.
          if (!menunggu) await onMulai();
          return;
        }
        if (r.status === 409) await onMulai();
        setGalat(j.pesan ?? 'Gagal membuka soal ujian.');
        return;
      }
      if (!(await muatHalamanSoal())) setGalat(GAGAL_MEMUAT_SOAL);
    } catch {
      setGalat('Tidak dapat terhubung ke server.');
    } finally {
      setProses(false);
    }
  }

  /** Tombol Muat ulang di ruang tunggu: segarkan state dari server, lalu ulangi pembukaan otomatis dari awal. */
  async function muatUlang() {
    setGalat(null);
    setProses(true);
    try {
      // Bila server sudah KERJAKAN/KONFIRMASI, komponen ini diganti; bila masih MENUNGGU, pembukaan otomatis diulang.
      if (await onMulai()) setPutaran((n) => n + 1);
      else setGalat('Tidak dapat terhubung ke server. Periksa koneksi, lalu tekan Muat ulang.');
    } finally {
      setProses(false);
    }
  }
  const aturan = [
    'Waktu mengikuti jam server. Ujian berakhir pada jam selesai yang sama untuk semua peserta, termasuk yang masuk terlambat.',
    'Jawaban tersimpan otomatis setiap kali berubah. Bila koneksi terputus, jawaban disimpan sementara di perangkat.',
    'Keluar dari halaman ujian atau pindah aplikasi dicatat dan dihitung pelanggaran. Tangkapan layar tidak diizinkan.',
    'Setiap pelanggaran mengunci layar: 1 menit untuk pelanggaran ke-1 dan ke-2, 5 menit untuk ke-3 dan seterusnya. Waktu ujian tetap berjalan selama terkunci, dan pelanggaran ke-3 ditandai di layar pengawas.',
    'Klik kanan, salin, tempel, dan cetak dinonaktifkan. Layar akan dipertahankan tetap menyala.',
    `Setelah jam selesai, Anda punya ${data.toleransi.edit} menit untuk menuntaskan jawaban, lalu jawaban terkunci dan hanya bisa dikumpulkan. Sistem mengumpulkan otomatis ${data.toleransi.kumpul} menit setelah jam selesai.`,
  ];
  return (
    <Bingkai lebar>
      <div className={`${DUA_KOLOM} ${LETAK_KONFIRMASI[menunggu ? 'tunggu' : data.adaHitungan ? 'hitungan' : 'biasa']}`}>
        <div className="lg:flex lg:flex-col lg:[grid-area:identitas]">
          <div>
            <span className="lencana bg-blue-100 text-navy">
              <ShieldCheck className="h-3.5 w-3.5" /> {menunggu ? 'Token benar · Ruang tunggu' : 'Token benar'}
            </span>
            <h1 className="mt-2 text-xl font-bold">Periksa identitas Anda</h1>
          </div>
          <div className="mt-4 lg:flex lg:flex-1 lg:flex-col">
            <KartuIdentitas d={data} />
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-600">
            <Clock className="h-4 w-4" /> {data.jumlahSoal} soal · berakhir {jam(data.waktu.selesai)} WIB
          </p>
        </div>
        <div className="lg:[grid-area:tatib]">
          <h2 className="mt-5 text-base font-bold lg:mt-0">Tata tertib</h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
            {aturan.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ol>
        </div>
        {data.adaHitungan && (
          <div className="mt-4 flex gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 lg:mt-5 lg:[grid-area:catatan]">
            <Calculator className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong>Ada soal hitungan.</strong> {INSTRUKSI_HITUNGAN} Kertas coretan dikumpulkan kepada pengawas.
            </p>
          </div>
        )}
        {galat && <p className="mt-3 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700 lg:[grid-area:galat]">{galat}</p>}
        {menunggu ? (
          <>
            <div className="mt-5 rounded-2xl bg-navy p-6 text-center text-white lg:flex lg:flex-col lg:justify-center lg:[grid-area:mundur]">
              <p className="text-sm text-blue-200">Soal terbuka otomatis dalam</p>
              <p className="angka mt-1 font-mono text-5xl font-bold">{formatSisa(sisa)}</p>
              <p className="mt-2 text-sm text-emas">Pukul {jam(data.waktu.mulai)} WIB</p>
            </div>
            <div className="lg:mt-2 lg:self-center lg:[grid-area:tombol]">
              {galat ? (
                <button className="btn-primer mt-3 w-full" onClick={muatUlang} disabled={proses}>
                  {proses && <Loader2 className="h-4 w-4 animate-spin" />} Muat ulang
                </button>
              ) : membuka ? (
                <p className="mt-3 flex items-center justify-center gap-2 text-sm font-semibold text-navy" aria-live="polite">
                  <Loader2 className="h-4 w-4 animate-spin" /> Membuka soal…
                </p>
              ) : siap ? (
                <p className="mt-3 text-center text-sm font-semibold text-emerald-700">Siap. Tetap di halaman ini, soal akan terbuka sendiri.</p>
              ) : sisa <= 0 ? (
                // Jam mulai sudah tiba tetapi siswa belum menekan "Saya siap": soal tidak dibuka tanpa persetujuannya.
                <button className="btn-primer mt-3 w-full text-base" onClick={mulai} disabled={proses}>
                  {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Mulai mengerjakan
                </button>
              ) : (
                <button
                  className="btn-garis mt-3 w-full"
                  onClick={() => {
                    siapkanPerangkat();
                    setSiap();
                  }}
                >
                  <ShieldCheck className="h-4 w-4" /> Saya siap
                </button>
              )}
              <p className="mt-2 text-center text-xs text-slate-500">
                {siap
                  ? 'Jangan tutup halaman ini. Kehadiran tercatat saat soal terbuka.'
                  : 'Menekan Saya siap atau Mulai berarti Anda menyetujui tata tertib di atas. Kehadiran tercatat saat soal terbuka.'}
              </p>
            </div>
          </>
        ) : (
          <div className="lg:self-end lg:[grid-area:tombol]">
            <button className="btn-primer mt-5 w-full text-base" onClick={mulai} disabled={proses || membuka}>
              {proses || membuka ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} {membuka ? 'Membuka soal…' : 'Mulai mengerjakan'}
            </button>
            <p className="mt-2 text-center text-xs text-slate-500">Menekan Mulai berarti Anda menyetujui tata tertib di atas. Kehadiran tercatat saat halaman soal terbuka.</p>
          </div>
        )}
      </div>
    </Bingkai>
  );
}

function LoginBerakhir() {
  return (
    <Bingkai>
      <Lock className="h-8 w-8 text-rose-600" />
      <h1 className="mt-3 text-xl font-bold">Sesi login berakhir</h1>
      <p className="mt-1 text-slate-600">
        Sesi login di perangkat ini sudah tidak berlaku (misalnya karena admin mereset login). Jawaban Anda yang sudah tersimpan tetap aman di server.
      </p>
      <Link href="/siswa" className="btn-primer mt-5 w-full">
        Login kembali
      </Link>
    </Bingkai>
  );
}
