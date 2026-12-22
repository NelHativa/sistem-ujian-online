'use client';

import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Camera,
  ClipboardList,
  Clock,
  DoorOpen,
  Download,
  Expand,
  FileClock,
  Hourglass,
  KeyRound,
  Loader2,
  Pencil,
  RotateCcw,
  Send,
  Timer,
  UserPlus,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Inisial } from '@/components/Inisial';
import { Modal } from '@/components/Modal';
import { Portal } from '@/components/Portal';
import { kirimJson } from '@/components/kirimData';
import { isoTanggalWIB, jam } from '@/lib/format';
import { AMBANG_PELANGGARAN_BERAT, pelanggaranBerat } from '@/lib/kunciLayar';
import { labelSingkat } from '@/lib/labelAktivitas';
import { pollingSaatTampak } from '@/lib/pollingTampak';
import { PanelWaktuSesi } from './PanelWaktuSesi';
import { PitaWaktu } from './PitaWaktu';

type Baris = {
  id: number;
  nama: string;
  noUrut: number;
  nis: string;
  kelas: string;
  status: 'BELUM_MASUK' | 'MENGERJAKAN' | 'SUDAH_KUMPUL' | 'TIDAK_HADIR';
  kehadiran: string;
  jamMasuk: string | null;
  jamKumpul: string | null;
  caraKumpul: string | null;
  /** Null bila rincian sesi sudah dipurge. */
  dijawab: number | null;
  totalSoal: number;
  pelanggaran: number;
  sedangKeluar: boolean;
  online: boolean;
  loginAktif: boolean;
  perangkat: string | null;
  aktivitas: { kode: string; waktu: string } | null;
  /** Sudah memasukkan token di ruang tunggu, belum masuk ujian (#17). */
  diRuangTunggu: boolean;
};
type Data = {
  serverNow: string;
  sesi: {
    id: number;
    token: string;
    fase: string;
    paketFinal: boolean;
    mulai: string;
    selesai: string;
    batasEdit: string;
    batasKumpul: string;
    ditutup: boolean;
    bukaMasuk: string;
    masukAwalMenit: number;
    toleransiKumpulMenit: number;
    toleransiEditMenit: number;
  };
  /** Jo #2: jendela unggah foto hitungan; `bawaan` true bila sesi memakai default Pengaturan. */
  unggahHitungan: { perlu: boolean; menit: number; bawaan: boolean; batas: string };
  baris: Baris[];
  ringkas: { terdaftar: number; belumMasuk: number; mengerjakan: number; sudahKumpul: number; tidakHadir: number; online: number; pelanggar: number };
};
type Info = { mapel: string; jenisUjian: string; guru: string; tipe: string; kelas: { id: number; nama: string }[]; batasTerlambat: number; ruang: string | null };

const LABEL_FASE: Record<string, string> = {
  BELUM_MULAI: 'Belum dimulai',
  BERLANGSUNG: 'Berlangsung',
  TOLERANSI_EDIT: 'Toleransi edit',
  TOLERANSI_KUMPUL: 'Toleransi kumpul',
  DITUTUP: 'Ditutup',
};
const STATUS: Record<Baris['status'], [string, string]> = {
  BELUM_MASUK: ['Belum masuk', 'bg-slate-100 text-slate-600'],
  MENGERJAKAN: ['Mengerjakan', 'bg-blue-100 text-navy'],
  SUDAH_KUMPUL: ['Sudah kumpul', 'bg-emerald-100 text-emerald-700'],
  TIDAK_HADIR: ['Tidak hadir', 'bg-rose-100 text-rose-700'],
};
const CARA: Record<string, string> = { MANUAL: 'manual', OTOMATIS: 'otomatis', PAKSA_ADMIN: 'dipaksa admin' };

type Aksi = { aksi: string; pesertaId?: number; judul: string; isi: string; token?: string; menit?: number | null; masukAwalMenit?: number; toleransiKumpulMenit?: number };

export type ModePantau = 'ADMIN' | 'PENGAWAS';

/**
 * Dashboard pemantauan sesi. Mode PENGAWAS (guru pengawas) hanya memantau, melihat token, dan mereset login;
 * aksi khusus admin (ubah token, paksa kumpul, susulan, ekspor, log) disembunyikan dan juga ditolak di server.
 */
export function Pantau({ sesiId, info, mode = 'ADMIN', tambahan }: { sesiId: number; info: Info; mode?: ModePantau; tambahan?: React.ReactNode }) {
  const admin = mode === 'ADMIN';
  const baseApi = admin ? `/api/admin/sesi/${sesiId}` : `/api/guru/mengawas/${sesiId}`;
  const [d, setD] = useState<Data | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [kelas, setKelas] = useState('SEMUA');
  const [filter, setFilter] = useState('SEMUA');
  const [urut, setUrut] = useState<'NO' | 'PELANGGARAN'>('NO');
  const [aksi, setAksi] = useState<Aksi | null>(null);
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [tokenBesar, setTokenBesar] = useState(false);
  const [editToken, setEditToken] = useState(false);
  const [tokenBaru, setTokenBaru] = useState('');
  const [editDurasi, setEditDurasi] = useState(false);
  const [durasiBaru, setDurasiBaru] = useState('');
  const [editWaktu, setEditWaktu] = useState(false);
  const [masukAwalBaru, setMasukAwalBaru] = useState('');
  const [kumpulBaru, setKumpulBaru] = useState('');
  /** Raka #10: isian modal Ubah jam (tanggal dan jam WIB), null bila modal tertutup. */
  const [ubahJam, setUbahJam] = useState<{ tanggal: string; mulai: string; selesai: string } | null>(null);
  const [galatJam, setGalatJam] = useState<string | null>(null);
  const [notif, setNotif] = useState<string[]>([]);
  const [now, setNow] = useState(Date.now());
  const sebelumnya = useRef<Map<number, number> | null>(null);
  const offset = useRef(0);

  const muat = useCallback(async () => {
    try {
      const r = await fetch(`${baseApi}/pantau`, { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) return setGalat(j.pesan);
      offset.current = Date.parse(j.serverNow) - Date.now();
      setGalat(null);
      // PANTAU-07: notifikasi saat siswa mencapai pelanggaran ke-3
      const lama = sebelumnya.current;
      if (lama) {
        const baru = (j.baris as Baris[]).filter((b) => pelanggaranBerat(b.pelanggaran) && !pelanggaranBerat(lama.get(b.id) ?? 0)).map((b) => `${b.nama} (${b.kelas}) mencapai pelanggaran ke-${b.pelanggaran}`);
        if (baru.length) setNotif((n) => [...baru, ...n].slice(0, 5));
      }
      sebelumnya.current = new Map((j.baris as Baris[]).map((b) => [b.id, b.pelanggaran]));
      setD(j);
    } catch {
      setGalat('Gagal memuat data. Mencoba lagi…');
    }
  }, [baseApi]);

  // Layar token besar menutupi seluruh layar: pastikan bisa ditutup dengan Esc, tidak hanya dengan ketukan.
  useEffect(() => {
    if (!tokenBesar) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setTokenBesar(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [tokenBesar]);

  useEffect(() => {
    // #17: polling berhenti saat tab tersembunyi, dan langsung menyegarkan saat tab tampak lagi.
    const hentiPolling = pollingSaatTampak(muat, 5000);
    const id2 = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      hentiPolling();
      clearInterval(id2);
    };
  }, [muat]);

  const baris = useMemo(() => {
    if (!d) return [];
    let b = d.baris;
    if (kelas !== 'SEMUA') b = b.filter((x) => x.kelas === kelas);
    if (filter === 'PELANGGAR') b = b.filter((x) => x.pelanggaran > 0);
    else if (filter === 'RUANG_TUNGGU') b = b.filter((x) => x.diRuangTunggu);
    else if (filter === 'BELUM_DATANG') b = b.filter((x) => x.status === 'BELUM_MASUK' && !x.diRuangTunggu);
    else if (filter !== 'SEMUA') b = b.filter((x) => x.status === filter);
    if (urut === 'PELANGGARAN') b = [...b].sort((x, y) => y.pelanggaran - x.pelanggaran || x.noUrut - y.noUrut);
    return b;
  }, [d, kelas, filter, urut]);

  async function jalankan(a: Aksi) {
    setProses(true);
    try {
      const r = await fetch(`${baseApi}/aksi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi: a.aksi, pesertaId: a.pesertaId, token: a.token, menit: a.menit, masukAwalMenit: a.masukAwalMenit, toleransiKumpulMenit: a.toleransiKumpulMenit }),
      });
      const j = await r.json();
      setPesan(j.pesan ?? (r.ok ? 'Berhasil.' : 'Gagal.'));
      if (r.ok) {
        setAksi(null);
        setEditToken(false);
        setEditDurasi(false);
        setEditWaktu(false);
      }
      await muat();
    } finally {
      setProses(false);
    }
  }

  async function simpanJam() {
    if (!ubahJam || !d) return;
    setProses(true);
    setGalatJam(null);
    const belumMulai = d.sesi.fase === 'BELUM_MULAI';
    // Jam mulai hanya dikirim sebelum ujian dimulai; setelah itu server menolaknya.
    const isi = belumMulai ? { tanggal: ubahJam.tanggal, jamMulai: ubahJam.mulai, jamSelesai: ubahJam.selesai } : { tanggal: isoTanggalWIB(new Date(d.sesi.mulai)), jamSelesai: ubahJam.selesai };
    const r = await kirimJson<{ pesan: string }>(baseApi, 'PATCH', isi);
    setProses(false);
    if (!r.ok) return setGalatJam(r.pesan);
    setUbahJam(null);
    setPesan(r.isi.pesan);
    await muat();
  }

  if (!d)
    return (
      <div className="flex items-center gap-2 text-slate-500">
        {galat ?? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Memuat…
          </>
        )}
      </div>
    );

  const s = d.sesi;
  const nowS = now + offset.current;
  const menungguRuangTunggu = s.fase === 'BELUM_MULAI' && nowS < Date.parse(s.bukaMasuk);
  const target = s.fase === 'BELUM_MULAI' ? (menungguRuangTunggu ? s.bukaMasuk : s.mulai) : s.fase === 'BERLANGSUNG' ? s.selesai : s.fase === 'TOLERANSI_EDIT' ? s.batasEdit : s.batasKumpul;
  const labelTarget = s.fase === 'BELUM_MULAI' ? (menungguRuangTunggu ? 'ruang tunggu dibuka dalam' : 'mulai dalam') : s.fase === 'BERLANGSUNG' ? 'sisa waktu' : s.fase === 'TOLERANSI_EDIT' ? 'jawaban terkunci dalam' : 'paksa kumpul otomatis dalam';
  const R = d.ringkas;
  const diRuangTunggu = d.baris.filter((b) => b.diRuangTunggu).length;

  return (
    <>
      <Link href={admin ? '/admin/beranda' : '/guru/mengawas'} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> {admin ? 'Jadwal' : 'Sesi yang saya awasi'}
      </Link>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">
                {info.mapel} · {info.kelas.map((k) => k.nama).join(', ')}
              </h1>
              {info.tipe === 'SUSULAN' && <span className="lencana bg-violet-100 text-violet-700">Susulan</span>}
            </div>
            <ul className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-700">
              <li className="lencana bg-navy-light text-navy">{info.jenisUjian}</li>
              <li className="angka flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-slate-400" /> {jam(s.mulai)}–{jam(s.selesai)} WIB
              </li>
              <li className="flex items-center gap-1.5">
                <Hourglass className="h-4 w-4 text-slate-400" /> Batas terlambat {info.batasTerlambat} menit
              </li>
              <li className="flex items-center gap-1.5">
                <Inisial nama={info.guru} /> {info.guru} <span className="text-xs text-slate-500">penyusun</span>
              </li>
              {info.ruang && (
                <li className="flex items-center gap-1.5">
                  <DoorOpen className="h-4 w-4 text-slate-400" /> Ruang {info.ruang}
                </li>
              )}
            </ul>
          </div>
          <PanelWaktuSesi jadwal={s} fase={s.fase} labelFase={LABEL_FASE[s.fase]} ringkas={R} sekarang={nowS} target={target} labelTarget={labelTarget} jam={jam} />
        </div>
        <div className="flex flex-col gap-3 md:flex-row lg:w-[22rem] lg:shrink-0 lg:flex-col">
          <div className="kartu flex items-center gap-3 p-3 md:flex-1 md:justify-between md:px-4">
            <div>
              <div className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <KeyRound className="h-3.5 w-3.5" /> Token
              </div>
              <div className="angka font-mono text-3xl font-bold tracking-[0.2em] text-navy">{s.token}</div>
            </div>
            <div className="flex flex-col gap-1">
              <button className="btn-garis btn-kecil" onClick={() => setTokenBesar(true)}>
                <Expand className="h-3.5 w-3.5" /> Tampilkan besar
              </button>
              {admin && <div className="flex gap-1">
                <button
                  className="btn-garis btn-kecil flex-1"
                  onClick={() => {
                    setTokenBaru(s.token);
                    setEditToken(true);
                  }}
                  disabled={s.ditutup}
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  className="btn-garis btn-kecil flex-1"
                  disabled={s.ditutup}
                  onClick={() => setAksi({ aksi: 'TOKEN_BUAT_ULANG', judul: 'Buat ulang token?', isi: 'Sistem membuat token 6 digit baru. Token lama langsung tidak berlaku bagi siswa yang belum masuk.' })}
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Baru
                </button>
              </div>}
            </div>
          </div>
          <div className="kartu flex flex-1 flex-col justify-center p-3 md:px-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Timer className="h-3.5 w-3.5" /> Waktu masuk & kumpul
              </div>
              {admin && (
                <button
                  className="btn-garis btn-kecil"
                  disabled={s.ditutup}
                  onClick={() => {
                    setMasukAwalBaru(String(s.masukAwalMenit));
                    setKumpulBaru(String(s.toleransiKumpulMenit));
                    setPesan(null);
                    setEditWaktu(true);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
              )}
            </div>
            <PitaWaktu masukAwal={s.masukAwalMenit} edit={s.toleransiEditMenit} kumpul={s.toleransiKumpulMenit} />
            {admin && (
              <button
                className="btn-garis btn-kecil mt-3 self-start"
                disabled={s.ditutup}
                onClick={() => {
                  setUbahJam({ tanggal: isoTanggalWIB(new Date(s.mulai)), mulai: jam(s.mulai), selesai: jam(s.selesai) });
                  setGalatJam(null);
                }}
              >
                <FileClock className="h-3.5 w-3.5" /> Ubah jam
              </button>
            )}
          </div>
        </div>
      </div>

      {tambahan}

      {d.unggahHitungan.perlu && (
        <div className="kartu mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 p-3 text-sm">
          <Camera className="h-4 w-4 shrink-0 text-slate-500" />
          <span className="text-slate-700">
            Unggah foto hitungan: <strong className="text-slate-900">{d.unggahHitungan.menit} menit</strong> setelah jam selesai
            {d.unggahHitungan.bawaan ? ' (default)' : ''} · ditutup <span className="angka">{jam(d.unggahHitungan.batas)}</span> WIB
          </span>
          <div className="ml-auto flex gap-1">
            <button
              className="btn-garis btn-kecil"
              onClick={() => {
                setDurasiBaru(String(d.unggahHitungan.menit));
                setEditDurasi(true);
              }}
            >
              <Pencil className="h-3.5 w-3.5" /> Ubah
            </button>
            {!d.unggahHitungan.bawaan && (
              <button
                className="btn-garis btn-kecil"
                onClick={() =>
                  setAksi({
                    aksi: 'ATUR_DURASI_UNGGAH',
                    menit: null,
                    judul: 'Kembalikan durasi unggah ke default?',
                    isi: 'Durasi unggah foto hitungan sesi ini kembali mengikuti default di Pengaturan global.',
                  })
                }
              >
                <RotateCcw className="h-3.5 w-3.5" /> Kembalikan ke default
              </button>
            )}
          </div>
        </div>
      )}

      {!s.paketFinal && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-rose-600 p-3 text-sm font-medium text-white">
          <AlertTriangle className="h-4 w-4" /> Paket soal belum Final. Siswa tidak dapat memulai ujian sampai guru memfinalkan paket.
        </div>
      )}
      {notif.length > 0 && (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
          <div className="flex items-center justify-between">
            <strong className="flex items-center gap-1.5">
              <Bell className="h-4 w-4" /> Notifikasi pelanggaran
            </strong>
            <button onClick={() => setNotif([])} aria-label="Tutup notifikasi">
              <X className="h-4 w-4" />
            </button>
          </div>
          <ul className="mt-1 list-disc pl-5">
            {notif.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}
      {pesan && (
        <div className="mb-4 flex items-center justify-between rounded-xl bg-navy-light p-3 text-sm text-navy">
          {pesan}
          <button onClick={() => setPesan(null)} aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {[
          ['Terdaftar', R.terdaftar, 'text-slate-900'],
          ['Belum masuk', R.belumMasuk, 'text-slate-600'],
          ['Mengerjakan', R.mengerjakan, 'text-navy'],
          ['Sudah kumpul', R.sudahKumpul, 'text-emerald-700'],
          ['Tidak hadir', R.tidakHadir, 'text-rose-700'],
          ['Online', R.online, 'text-emerald-700'],
          [`≥ ${AMBANG_PELANGGARAN_BERAT} pelanggaran`, R.pelanggar, 'text-rose-600'],
        ].map(([l, n, c]) => (
          <div key={l as string} className="kartu p-3">
            <div className="text-xs text-slate-500">{l}</div>
            <div className={`angka font-heading text-2xl font-bold ${c}`}>{n}</div>
            {l === 'Belum masuk' && diRuangTunggu > 0 && <div className="text-xs text-amber-700">{diRuangTunggu} di ruang tunggu</div>}
          </div>
        ))}
      </div>

      <div className="kartu overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <select className="input w-auto min-h-[38px] py-1 text-sm" value={kelas} onChange={(e) => setKelas(e.target.value)} aria-label="Filter kelas">
            <option value="SEMUA">Semua kelas</option>
            {info.kelas.map((k) => (
              <option key={k.id}>{k.nama}</option>
            ))}
          </select>
          <select className="input w-auto min-h-[38px] py-1 text-sm" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter status">
            <option value="SEMUA">Semua status</option>
            {/* #17: "Belum masuk" = belum datang + sudah di ruang tunggu, sama dengan kartu ringkasan. */}
            <option value="BELUM_MASUK">Belum masuk (semua)</option>
            <option value="BELUM_DATANG">Belum masuk: belum datang</option>
            <option value="RUANG_TUNGGU">Belum masuk: di ruang tunggu</option>
            <option value="MENGERJAKAN">Mengerjakan</option>
            <option value="SUDAH_KUMPUL">Sudah kumpul</option>
            <option value="TIDAK_HADIR">Tidak hadir</option>
            <option value="PELANGGAR">Ada pelanggaran</option>
          </select>
          <select className="input w-auto min-h-[38px] py-1 text-sm" value={urut} onChange={(e) => setUrut(e.target.value as 'NO' | 'PELANGGARAN')} aria-label="Urutkan">
            <option value="NO">Urut: No. urut</option>
            <option value="PELANGGARAN">Urut: pelanggaran terbanyak</option>
          </select>
          {admin && <div className="ml-auto flex flex-wrap gap-2">
            {R.mengerjakan > 0 && (
              <button
                className="btn-bahaya btn-kecil"
                onClick={() => setAksi({ aksi: 'PAKSA_KUMPUL_SEMUA', judul: 'Paksa kumpul seluruh sesi?', isi: `${R.mengerjakan} siswa yang sedang mengerjakan akan dikumpulkan sekarang dengan jawaban terakhir yang tersimpan.` })}
              >
                <Send className="h-3.5 w-3.5" /> Paksa kumpul semua
              </button>
            )}
            {s.ditutup && R.tidakHadir > 0 && (
              <Link href={`/admin/sesi/${sesiId}/susulan`} className="btn-primer btn-kecil">
                <UserPlus className="h-3.5 w-3.5" /> Buat sesi susulan
              </Link>
            )}
            {info.kelas.map((k) => (
              <a key={k.id} href={`/api/rekap?sesiId=${sesiId}&kelasId=${k.id}`} className="btn-garis btn-kecil">
                <Download className="h-3.5 w-3.5" /> Excel {k.nama}
              </a>
            ))}
          </div>}
        </div>
        <div className="overflow-x-auto">
          <table className="tabel">
            <thead>
              <tr>
                <th>No</th>
                <th>Nama</th>
                <th>Status</th>
                <th>Jam masuk</th>
                <th>Progres</th>
                <th>Aktivitas terakhir</th>
                <th>Online</th>
                <th>Pelanggaran</th>
                <th>Perangkat</th>
                <th className="text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {baris.map((b) => (
                <tr key={b.id} className={pelanggaranBerat(b.pelanggaran) ? 'bg-rose-50' : 'hover:bg-slate-50'}>
                  <td className="angka text-slate-500">{b.noUrut}</td>
                  <td>
                    <div className={`whitespace-nowrap font-semibold ${pelanggaranBerat(b.pelanggaran) ? 'text-rose-700' : ''}`}>{b.nama}</div>
                    <div className="text-xs text-slate-500">
                      {b.kelas} · <span className="font-mono">{b.nis}</span>
                    </div>
                  </td>
                  <td>
                    {b.diRuangTunggu ? (
                      <span className="lencana bg-amber-100 text-amber-800">Di ruang tunggu</span>
                    ) : (
                      <span className={`lencana ${STATUS[b.status][1]}`}>{STATUS[b.status][0]}</span>
                    )}
                    {b.status === 'SUDAH_KUMPUL' && (
                      <div className="mt-0.5 text-xs text-slate-500">
                        {jam(b.jamKumpul)} · {CARA[b.caraKumpul ?? ''] ?? ''}
                      </div>
                    )}
                  </td>
                  <td className="angka whitespace-nowrap text-sm">
                    {jam(b.jamMasuk)}
                    {b.kehadiran === 'TERLAMBAT' && <div className="text-xs font-semibold text-amber-700">Terlambat</div>}
                    {b.kehadiran === 'HADIR' && <div className="text-xs text-emerald-700">Hadir</div>}
                  </td>
                  <td className="min-w-[110px]">
                    {b.dijawab === null ? (
                      '—'
                    ) : (
                      <>
                        <div className="angka text-sm">
                          {b.dijawab}/{b.totalSoal}
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-slate-200">
                          <div className="h-1.5 rounded-full bg-navy" style={{ width: `${b.totalSoal ? (b.dijawab / b.totalSoal) * 100 : 0}%` }} />
                        </div>
                      </>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-xs text-slate-600">
                    {b.aktivitas ? (
                      <>
                        {labelSingkat(b.aktivitas.kode)}
                        <div className="angka text-slate-400">{jam(b.aktivitas.waktu)}</div>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    {b.status === 'MENGERJAKAN' ? (
                      b.online ? (
                        <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <Wifi className="h-3.5 w-3.5" /> Online
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs font-semibold text-slate-500">
                          <WifiOff className="h-3.5 w-3.5" /> Offline
                        </span>
                      )
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td>
                    <span
                      className={`angka inline-flex h-7 min-w-[28px] items-center justify-center rounded-full px-2 text-sm font-bold ${
                        pelanggaranBerat(b.pelanggaran) ? 'bg-rose-600 text-white' : b.pelanggaran > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {b.pelanggaran}
                    </span>
                    {b.sedangKeluar && <div className="mt-0.5 text-xs font-semibold text-rose-600">sedang keluar</div>}
                  </td>
                  <td className="whitespace-nowrap text-xs text-slate-500">{b.perangkat ?? '—'}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <button
                        className="btn-garis btn-kecil"
                        disabled={!b.loginAktif}
                        title={b.loginAktif ? 'Reset login' : 'Tidak ada login aktif'}
                        onClick={() =>
                          setAksi({ aksi: 'RESET_LOGIN', pesertaId: b.id, judul: `Reset login ${b.nama}?`, isi: 'Sesi login di perangkat lama berakhir. Siswa dapat login di perangkat baru, memasukkan token lagi, dan melanjutkan dengan jawaban yang sudah tersimpan.' })
                        }
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Reset
                      </button>
                      {admin && <button
                        className="btn-garis btn-kecil"
                        disabled={b.status !== 'MENGERJAKAN'}
                        onClick={() => setAksi({ aksi: 'PAKSA_KUMPUL', pesertaId: b.id, judul: `Paksa kumpul ${b.nama}?`, isi: 'Jawaban terakhir yang tersimpan langsung dikumpulkan dan siswa tidak dapat mengubahnya lagi.' })}
                      >
                        <Send className="h-3.5 w-3.5" /> Kumpul
                      </button>}
                      {admin && <Link href={`/admin/log/${b.id}`} className="btn-garis btn-kecil">
                        <FileClock className="h-3.5 w-3.5" /> Log
                      </Link>}
                    </div>
                  </td>
                </tr>
              ))}
              {!baris.length && (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-500">
                    <ClipboardList className="mx-auto mb-1 h-5 w-5" /> Tidak ada siswa untuk filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {aksi && (
        <Modal label="Konfirmasi tindakan" onTutup={() => !proses && setAksi(null)}>
          <h3 className="text-lg font-bold">{aksi.judul}</h3>
          <p className="mt-2 text-sm text-slate-600">{aksi.isi}</p>
          <p className="mt-2 text-xs text-slate-500">Tindakan ini dicatat di log.</p>
          <div className="mt-5 flex gap-2">
            <button className="btn-garis flex-1" onClick={() => setAksi(null)} disabled={proses}>
              Batal
            </button>
            <button className={`${aksi.aksi.startsWith('PAKSA') ? 'btn-bahaya' : 'btn-primer'} flex-1`} onClick={() => jalankan(aksi)} disabled={proses}>
              {proses && <Loader2 className="h-4 w-4 animate-spin" />} Ya, lanjutkan
            </button>
          </div>
        </Modal>
      )}
      {editToken && (
        <Modal label="Edit token" onTutup={() => setEditToken(false)}>
          <h3 className="text-lg font-bold">Edit token</h3>
          <p className="mt-1 text-sm text-slate-600">Tepat 6 digit angka. Token lama langsung tidak berlaku bagi siswa yang belum masuk.</p>
          <input
            className="input mt-4 text-center font-mono text-2xl tracking-[0.4em]"
            value={tokenBaru}
            onChange={(e) => setTokenBaru(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoFocus
          />
          <div className="mt-5 flex gap-2">
            <button className="btn-garis flex-1" onClick={() => setEditToken(false)}>
              Batal
            </button>
            <button
              className="btn-primer flex-1"
              disabled={tokenBaru.length !== 6 || proses}
              onClick={() => jalankan({ aksi: 'TOKEN_EDIT', token: tokenBaru, judul: '', isi: '' })}
            >
              Simpan token
            </button>
          </div>
        </Modal>
      )}
      {editDurasi && (
        <Modal label="Ubah durasi unggah foto hitungan" onTutup={() => !proses && setEditDurasi(false)}>
          <h3 className="text-lg font-bold">Durasi unggah foto hitungan</h3>
          <p className="mt-1 text-sm text-slate-600">
            Menit setelah jam selesai sesi, bilangan bulat 1–120. Berlaku untuk siswa yang sudah mengumpulkan, termasuk untuk membuka kembali jendela yang sudah
            tertutup. Tindakan ini dicatat di log.
          </p>
          <input
            className="input mt-4 text-center text-2xl"
            type="number"
            min={1}
            max={120}
            step={1}
            inputMode="numeric"
            value={durasiBaru}
            onChange={(e) => setDurasiBaru(e.target.value.replace(/\D/g, '').slice(0, 3))}
            aria-label="Durasi dalam menit"
            autoFocus
          />
          <div className="mt-5 flex gap-2">
            <button className="btn-garis flex-1" onClick={() => setEditDurasi(false)} disabled={proses}>
              Batal
            </button>
            <button
              className="btn-primer flex-1"
              disabled={proses || !(Number(durasiBaru) >= 1 && Number(durasiBaru) <= 120)}
              onClick={() => jalankan({ aksi: 'ATUR_DURASI_UNGGAH', menit: Number(durasiBaru), judul: '', isi: '' })}
            >
              {proses && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
            </button>
          </div>
        </Modal>
      )}
      {ubahJam && (
        <Modal label="Ubah jam sesi" onTutup={() => !proses && setUbahJam(null)}>
          <h3 className="text-lg font-bold">Ubah jam sesi</h3>
          <p className="mt-1 text-sm text-slate-600">
            {s.fase === 'BELUM_MULAI'
              ? 'Jam mulai dan selesai boleh diubah ke waktu yang belum lewat.'
              : 'Ujian sudah dimulai, jadi hanya jam selesai yang bisa diubah. Memperpanjang jam selesai membuka lagi jawaban siswa yang belum mengumpulkan; yang sudah mengumpulkan tetap.'}{' '}
            Layar siswa mengikuti jam baru tanpa dimuat ulang. Perubahan dicatat di log.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="ubah-tanggal">
                Tanggal
              </label>
              <input
                id="ubah-tanggal"
                type="date"
                className="input"
                value={ubahJam.tanggal}
                disabled={s.fase !== 'BELUM_MULAI'}
                onChange={(e) => setUbahJam({ ...ubahJam, tanggal: e.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="ubah-mulai">
                Jam mulai (WIB)
              </label>
              <input
                id="ubah-mulai"
                type="time"
                className="input"
                value={ubahJam.mulai}
                disabled={s.fase !== 'BELUM_MULAI'}
                onChange={(e) => setUbahJam({ ...ubahJam, mulai: e.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="ubah-selesai">
                Jam selesai (WIB)
              </label>
              <input id="ubah-selesai" type="time" className="input" value={ubahJam.selesai} onChange={(e) => setUbahJam({ ...ubahJam, selesai: e.target.value })} />
            </div>
          </div>
          {galatJam && <p className="mt-3 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{galatJam}</p>}
          <div className="mt-5 flex gap-2">
            <button className="btn-garis flex-1" onClick={() => setUbahJam(null)} disabled={proses}>
              Batal
            </button>
            <button className="btn-primer flex-1" disabled={proses || !ubahJam.selesai || !ubahJam.mulai || !ubahJam.tanggal} onClick={simpanJam}>
              {proses && <Loader2 className="h-4 w-4 animate-spin" />} Simpan jam
            </button>
          </div>
        </Modal>
      )}
      {editWaktu && (
        <Modal label="Edit waktu masuk dan kumpul" onTutup={() => !proses && setEditWaktu(false)}>
          <h3 className="text-lg font-bold">Edit waktu masuk dan kumpul</h3>
          <p className="mt-1 text-sm text-slate-600">
            Siswa dapat memasukkan token sejak sekian menit sebelum jam mulai; soal terbuka otomatis tepat jam mulai. Server mengumpulkan otomatis sekian menit setelah jam
            selesai.
          </p>
          <div className="mt-4 space-y-3">
            <div>
              <label className="label" htmlFor="masuk-awal-menit">
                Masuk lebih awal (menit)
              </label>
              <input id="masuk-awal-menit" type="number" min={0} max={60} className="input" value={masukAwalBaru} onChange={(e) => setMasukAwalBaru(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="toleransi-kumpul-menit">
                Toleransi kumpul (menit)
              </label>
              <input id="toleransi-kumpul-menit" type="number" min={1} max={60} className="input" value={kumpulBaru} onChange={(e) => setKumpulBaru(e.target.value)} />
              <p className="mt-1.5 text-xs text-slate-500">Lama jawaban masih bisa diubah (toleransi edit) berlaku untuk semua sesi dan diatur Admin Utama di Pengaturan.</p>
            </div>
          </div>
          {pesan && <p className="mt-3 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{pesan}</p>}
          <div className="mt-5 flex gap-2">
            <button className="btn-garis flex-1" onClick={() => setEditWaktu(false)} disabled={proses}>
              Batal
            </button>
            <button
              className="btn-primer flex-1"
              disabled={proses || masukAwalBaru === '' || kumpulBaru === ''}
              onClick={() => jalankan({ aksi: 'ATUR_WAKTU', masukAwalMenit: Number(masukAwalBaru), toleransiKumpulMenit: Number(kumpulBaru), judul: '', isi: '' })}
            >
              {proses && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
            </button>
          </div>
        </Modal>
      )}
      {tokenBesar && (
        <Portal>
        <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-gradient-to-b from-navy to-navy-dark p-6 text-white" onClick={() => setTokenBesar(false)}>
          <p className="font-heading text-2xl text-emas">
            Token {info.mapel} · {info.kelas.map((k) => k.nama).join(', ')}
          </p>
          <p className="angka mt-4 font-mono text-[18vw] font-bold leading-none tracking-[0.15em] sm:text-[12vw]">{s.token}</p>
          <p className="mt-6 text-blue-200">Ketuk di mana saja untuk menutup</p>
        </div>
        </Portal>
      )}
    </>
  );
}
