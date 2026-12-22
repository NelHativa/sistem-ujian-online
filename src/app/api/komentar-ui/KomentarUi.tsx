'use client';

import { MessageSquarePlus, X } from 'lucide-react';
import { useEffect, useReducer, useRef, useState } from 'react';
import type { Komentar } from './berkas';
import { elemenDiTitik, jalurElemen, teksElemen } from './elemen';

/**
 * ALAT SEMENTARA: komentar UI. Tombol mengambang untuk mengklik elemen di halaman mana pun lalu menulis komentar,
 * yang disimpan ke docs/komentar-ui.md. Hanya tampil di `npm run dev` dengan `KOMENTAR_UI=1` di `.env`.
 *
 * Cara menghapus:
 * 1. Hapus folder src/app/api/komentar-ui/ dan tests/komentarUi.test.ts.
 * 2. Hapus satu baris `import('./api/komentar-ui/KomentarUi')` di src/app/layout.tsx.
 * 3. Hapus KOMENTAR_UI di .env dan .env.example, dan docs/komentar-ui.md bila tidak diperlukan lagi.
 */
export function KomentarUi() {
  const alat = useRef<HTMLDivElement>(null);
  const [aktif, setAktif] = useState(false);
  const [elemen, setElemen] = useState<Element | null>(null);
  /** Keterangan elemen yang sudah diklik. Selama terisi, form komentar terbuka. */
  const [pilihan, setPilihan] = useState<Omit<Komentar, 'komentar'> | null>(null);
  const [komentar, setKomentar] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);
  const [galat, setGalat] = useState('');
  const [nomorTerakhir, setNomorTerakhir] = useState<number | null>(null);
  const [, hitungUlangKotak] = useReducer((n: number) => n + 1, 0);

  function tutupForm() {
    setPilihan(null);
    setElemen(null);
    setKomentar('');
    setGalat('');
  }

  function gantiAktif() {
    tutupForm();
    setNomorTerakhir(null);
    setAktif(!aktif);
  }

  // Peristiwa di dalam alat ini ditahan sebelum sampai ke halaman: Modal menutup saat Esc, dan palet rumus menutup saat
  // ada mousedown di luarnya, padahal keduanya mungkin sedang dikomentari. Tanpa daftar dependensi agar selalu memakai state terbaru.
  useEffect(() => {
    const diAlat = (e: Event) => !!alat.current?.contains(e.target as Node);
    const tekan = (e: MouseEvent) => {
      if (diAlat(e)) e.stopPropagation();
    };
    const tombol = (e: KeyboardEvent) => {
      const keluar = aktif && e.key === 'Escape';
      if (!keluar && !diAlat(e)) return;
      e.stopPropagation();
      if (!keluar) return;
      e.preventDefault();
      if (pilihan) tutupForm();
      else gantiAktif();
    };
    window.addEventListener('mousedown', tekan, true);
    window.addEventListener('keydown', tombol, true);
    window.addEventListener('scroll', hitungUlangKotak, true);
    window.addEventListener('resize', hitungUlangKotak);
    return () => {
      window.removeEventListener('mousedown', tekan, true);
      window.removeEventListener('keydown', tombol, true);
      window.removeEventListener('scroll', hitungUlangKotak, true);
      window.removeEventListener('resize', hitungUlangKotak);
    };
  });

  function pilih(e: React.MouseEvent) {
    // Salah klik boleh langsung diganti, kecuali komentarnya sudah mulai ditulis.
    if (pilihan && komentar.trim()) return;
    const el = elemenDiTitik(e.clientX, e.clientY, alat.current);
    setElemen(el);
    setGalat('');
    setPilihan({
      halaman: location.pathname + location.search,
      elemen: jalurElemen(el),
      teks: teksElemen(el),
      layar: `${window.innerWidth} × ${window.innerHeight}`,
    });
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setMenyimpan(true);
    setGalat('');
    try {
      const r = await fetch('/api/komentar-ui', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...pilihan, komentar }),
      });
      if (!r.ok) throw new Error(`Status ${r.status}`);
      const { nomor } = (await r.json()) as { nomor: number };
      tutupForm();
      setNomorTerakhir(nomor);
    } catch {
      setGalat('Komentar belum tersimpan. Periksa server dev, lalu tekan Simpan lagi.');
    } finally {
      setMenyimpan(false);
    }
  }

  const kotak = elemen?.getBoundingClientRect();
  const formDiAtas = !!kotak && kotak.top > window.innerHeight / 2;

  return (
    <div ref={alat} data-komentar-ui className="relative z-[1000] print:hidden">
      {aktif && (
        // Lapisan transparan menerima semua klik, jadi tombol dan tautan di halaman tidak ikut terpicu dan tombol nonaktif tetap bisa dipilih.
        <div
          className="fixed inset-0 cursor-crosshair"
          onPointerMove={(e) => !pilihan && setElemen(elemenDiTitik(e.clientX, e.clientY, alat.current))}
          onClick={pilih}
        />
      )}
      {aktif && kotak && (
        <div
          className="pointer-events-none fixed border-2 border-fuchsia-600 bg-fuchsia-500/10"
          style={{ left: kotak.left, top: kotak.top, width: kotak.width, height: kotak.height }}
        />
      )}

      {aktif && !pilihan && (
        <p role="status" className="pointer-events-none fixed inset-x-3 bottom-3 mx-auto w-fit rounded-full bg-slate-900 px-4 py-2 text-center text-xs text-white">
          {nomorTerakhir && <strong>Komentar #{nomorTerakhir} tersimpan. </strong>}
          Klik elemen yang ingin dikomentari. Esc untuk selesai.
        </p>
      )}

      {pilihan && (
        <form onSubmit={simpan} className={`kartu fixed inset-x-3 p-4 shadow-2xl sm:left-auto sm:w-96 ${formDiAtas ? 'top-3' : 'bottom-3'}`}>
          <div className="line-clamp-2 text-sm font-semibold text-slate-900">{pilihan.teks || 'Elemen tanpa teks'}</div>
          <div className="mt-0.5 truncate font-mono text-xs text-slate-500">{pilihan.elemen}</div>
          <textarea
            autoFocus
            aria-label="Komentar"
            placeholder="Tulis komentar"
            className="input mt-3 min-h-[96px] py-2"
            maxLength={2000}
            value={komentar}
            onChange={(e) => setKomentar(e.target.value)}
          />
          {galat && (
            <p role="alert" className="mt-2 text-sm text-rose-700">
              {galat}
            </p>
          )}
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" className="btn-garis btn-kecil" onClick={tutupForm}>
              Batal
            </button>
            <button type="submit" className="btn-primer btn-kecil" disabled={menyimpan || !komentar.trim()}>
              {menyimpan ? 'Menyimpan…' : 'Simpan'}
            </button>
          </div>
        </form>
      )}

      {!pilihan && (
        <button
          type="button"
          aria-pressed={aktif}
          aria-label={aktif ? 'Selesai berkomentar' : 'Komentari tampilan'}
          title={aktif ? 'Selesai berkomentar' : 'Komentari tampilan'}
          onClick={gantiAktif}
          className="fixed right-2 top-2/3 flex h-10 w-10 items-center justify-center rounded-full bg-fuchsia-700 text-white shadow-lg hover:bg-fuchsia-800"
        >
          {aktif ? <X className="h-5 w-5" /> : <MessageSquarePlus className="h-5 w-5" />}
        </button>
      )}
    </div>
  );
}
