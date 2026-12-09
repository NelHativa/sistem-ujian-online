'use client';

import { ChevronLeft, ChevronRight, Download, ExternalLink, FileImage, FileText, Images, Minus, Plus, RotateCw, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { jam, ukuranBerkas } from '@/lib/format';
import { Portal } from './Portal';

/** Lampiran foto/PDF lembar hitungan siswa, seperti dikirim halaman (LampiranTampil di src/lib/lampiranHitungan.ts). */
export type Lampiran = { id: number; namaAsli: string; mime: string; ukuran: number; createdAt: string };

/** File disajikan route staf milik Jo #2 (hak akses diperiksa di sana). */
export const srcLampiran = (id: number) => `/api/lampiran/${id}`;
const pdf = (l: Lampiran) => l.mime === 'application/pdf';
/** HEIC (foto iPhone) belum bisa ditampilkan Chrome/Firefox, jadi hanya disediakan untuk diunduh. */
const heic = (l: Lampiran) => l.mime === 'image/heic';
const jenis = (l: Lampiran) => (pdf(l) ? 'PDF' : heic(l) ? 'HEIC' : 'Foto');
const keterangan = (l: Lampiran) => `${l.namaAsli} · ${jenis(l)} · ${ukuranBerkas(l.ukuran)} · diunggah ${jam(l.createdAt)} WIB`;

/** Gambar mini semua lampiran; klik salah satu untuk membuka penampil. */
export function DaftarLampiran({ lampiran, kecil = false }: { lampiran: Lampiran[]; kecil?: boolean }) {
  const [buka, setBuka] = useState<number | null>(null);
  return (
    <>
      <ul className="flex flex-wrap gap-2">
        {lampiran.map((l, i) => (
          <li key={l.id}>
            <button
              type="button"
              onClick={() => setBuka(i)}
              className={`block overflow-hidden rounded-lg border border-slate-200 bg-white transition-colors hover:border-navy ${kecil ? 'h-16 w-16' : 'h-24 w-24'}`}
              aria-label={`Perbesar lampiran ${i + 1} dari ${lampiran.length}`}
              title={keterangan(l)}
            >
              {pdf(l) ? (
                <span className="flex h-full w-full flex-col items-center justify-center gap-0.5 bg-slate-50 text-rose-700">
                  <FileText className={kecil ? 'h-5 w-5' : 'h-7 w-7'} />
                  <span className="text-[10px] font-bold">PDF</span>
                </span>
              ) : heic(l) ? (
                <span className="flex h-full w-full flex-col items-center justify-center gap-0.5 bg-slate-50 text-sky-700">
                  <FileImage className={kecil ? 'h-5 w-5' : 'h-7 w-7'} />
                  <span className="text-[10px] font-bold">HEIC · Unduh</span>
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={srcLampiran(l.id)} alt={`Foto hitungan ${i + 1}`} loading="lazy" draggable={false} className="h-full w-full object-cover" />
              )}
            </button>
          </li>
        ))}
      </ul>
      {buka != null && <PenampilLampiran lampiran={lampiran} awal={buka} onTutup={() => setBuka(null)} />}
    </>
  );
}

/** Tombol yang langsung membuka penampil (dipakai di samping jawaban soal hitungan). */
export function TombolLampiran({ lampiran, label }: { lampiran: Lampiran[]; label: string }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <button type="button" className="btn-garis btn-kecil" onClick={() => setBuka(true)}>
        <Images className="h-3.5 w-3.5" /> {label}
      </button>
      {buka && <PenampilLampiran lampiran={lampiran} awal={0} onTutup={() => setBuka(false)} />}
    </>
  );
}

/**
 * Penampil layar penuh: perbesar/perkecil, putar 90° (foto kertas sering terambil miring), pindah lampiran dengan tombol
 * atau panah kiri/kanan, Esc untuk menutup. PDF ditampilkan dengan penampil bawaan browser, plus tautan tab baru.
 */
function PenampilLampiran({ lampiran, awal, onTutup }: { lampiran: Lampiran[]; awal: number; onTutup: () => void }) {
  const [i, setI] = useState(awal);
  const [skala, setSkala] = useState(1);
  const [putar, setPutar] = useState(0);
  const [dimensi, setDimensi] = useState<{ w: number; h: number } | null>(null);
  const l = lampiran[i];

  const pindah = useCallback(
    (arah: number) => {
      setI((x) => (x + arah + lampiran.length) % lampiran.length);
      setSkala(1);
      setPutar(0);
      setDimensi(null);
    },
    [lampiran.length],
  );

  useEffect(() => {
    const overflowLama = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const tombol = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onTutup();
      else if (e.key === 'ArrowRight' && lampiran.length > 1) pindah(1);
      else if (e.key === 'ArrowLeft' && lampiran.length > 1) pindah(-1);
    };
    window.addEventListener('keydown', tombol);
    return () => {
      document.body.style.overflow = overflowLama;
      window.removeEventListener('keydown', tombol);
    };
  }, [onTutup, pindah, lampiran.length]);

  // Kotak foto mengikuti rasio yang terlihat (tertukar bila diputar 90°/270°). Pada skala 100% foto muat utuh di layar;
  // memperbesar melebarkan kotak sehingga bisa digeser. Sebelum foto termuat dipakai rasio kertas potret 3:4.
  const miring = putar % 180 !== 0;
  const w = dimensi?.w ?? 3;
  const h = dimensi?.h ?? 4;
  const rasio = miring ? h / w : w / h;

  return (
    <Portal>
      <div className="fixed inset-0 z-[70] flex flex-col bg-slate-950/95" role="dialog" aria-modal="true" aria-label="Lampiran lembar hitungan">
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 text-white">
          <p className="text-sm">
            <span className="font-semibold">
              Lampiran {i + 1} dari {lampiran.length}
            </span>
            <span className="ml-2 break-all text-slate-300">{keterangan(l)}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {!pdf(l) && !heic(l) && (
              <>
                <button className="btn btn-kecil bg-white/10 text-white" onClick={() => setSkala((s) => Math.max(0.5, s - 0.5))} aria-label="Perkecil">
                  <Minus className="h-4 w-4" />
                </button>
                <span className="angka w-12 text-center text-sm">{Math.round(skala * 100)}%</span>
                <button className="btn btn-kecil bg-white/10 text-white" onClick={() => setSkala((s) => Math.min(4, s + 0.5))} aria-label="Perbesar">
                  <Plus className="h-4 w-4" />
                </button>
                <button className="btn btn-kecil bg-white/10 text-white" onClick={() => setPutar((p) => (p + 90) % 360)}>
                  <RotateCw className="h-4 w-4" /> Putar
                </button>
              </>
            )}
            {!heic(l) && (
              <a href={srcLampiran(l.id)} target="_blank" rel="noopener noreferrer" className="btn btn-kecil bg-white/10 text-white">
                <ExternalLink className="h-4 w-4" /> Tab baru
              </a>
            )}
            <a href={srcLampiran(l.id)} download={l.namaAsli} className="btn btn-kecil bg-white/10 text-white">
              <Download className="h-4 w-4" /> Unduh
            </a>
            <button className="btn btn-kecil bg-white text-slate-900" onClick={onTutup}>
              <X className="h-4 w-4" /> Tutup
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto px-3 pb-3 sm:px-14">
          {pdf(l) ? (
            <iframe key={l.id} src={srcLampiran(l.id)} title={`Lampiran ${i + 1} (PDF)`} className="h-full w-full rounded-lg bg-white" />
          ) : heic(l) ? (
            <div className="mx-auto mt-10 max-w-md rounded-lg bg-white p-6 text-center text-slate-700">
              <FileImage className="mx-auto mb-3 h-10 w-10 text-sky-700" />
              <p className="font-semibold text-slate-900">Foto HEIC (dari iPhone) tidak bisa ditampilkan di browser ini.</p>
              <p className="mt-1 text-sm">Unduh filenya, lalu buka dengan aplikasi Foto di Windows atau Mac, atau dengan Safari.</p>
              <a href={srcLampiran(l.id)} download={l.namaAsli} className="btn-primer mt-4 inline-flex">
                <Download className="h-4 w-4" /> Unduh {l.namaAsli}
              </a>
            </div>
          ) : (
            <div className="relative mx-auto" style={{ width: `min(${skala * 100}%, calc(${skala} * (100dvh - 7rem) * ${rasio}))`, aspectRatio: String(rasio) }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={l.id}
                src={srcLampiran(l.id)}
                alt={`Foto hitungan ${i + 1}`}
                draggable={false}
                onLoad={(e) => setDimensi({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                className="absolute left-1/2 top-1/2 max-w-none rounded-lg bg-white"
                style={{
                  width: miring ? `${(w / h) * 100}%` : '100%',
                  height: miring ? `${(h / w) * 100}%` : '100%',
                  transform: `translate(-50%, -50%) rotate(${putar}deg)`,
                }}
              />
            </div>
          )}
        </div>
        {lampiran.length > 1 && (
          <>
            {/* Bukan .btn: efek tekan .btn mengganti transform dan membuat tombol melompat dari posisi tengahnya. */}
            <button
              className="fixed left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              onClick={() => pindah(-1)}
              aria-label="Lampiran sebelumnya"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              className="fixed right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              onClick={() => pindah(1)}
              aria-label="Lampiran berikutnya"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>
    </Portal>
  );
}
