'use client';

// Editor teks soal dengan toolbar format dan rumus. Penulisannya disimpan sebagai teks biasa dengan penanda ringkas
// (aturan di src/lib/teksKaya.ts), jadi tombol di sini hanya menyisipkan penanda di posisi kursor. Pratinjau memakai penampil
// yang sama dengan layar siswa. Belum ada kode PRD untuk editor rumus; rujukannya docs/PEMBAGIAN-TUGAS.md (Gusti #3).
import { Bold, CircleHelp, Italic, Sigma, Table } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { TeksKaya } from '@/components/TeksKaya';
import { PALET_RUMUS } from '@/lib/paletRumus';
import { htmlRumus, masalahRumus } from '@/lib/rumus';
import { adaFormat, sisipkanBlok, sisipkanFormat, sisipkanRumus, templatTabel, type CuplikanRumus, type HasilSisip } from '@/lib/teksKaya';

type Kolom = HTMLTextAreaElement | HTMLInputElement;

/** Terapkan hasil penyisipan ke kolom terkontrol, lalu kembalikan fokus dan pilihan setelah React memperbarui nilainya. */
function useTerapkan<T extends Kolom>(onChange: (v: string) => void) {
  const ref = useRef<T>(null);
  const pilihan = (): [number, number] => {
    const el = ref.current;
    const n = el?.value.length ?? 0;
    return [el?.selectionStart ?? n, el?.selectionEnd ?? n];
  };
  const terapkan = (h: HasilSisip) => {
    onChange(h.teks);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(h.mulai, h.akhir);
    });
  };
  return { ref, pilihan, terapkan };
}

/** Panel melayang yang tertutup saat klik di luar atau tombol Esc. */
function Melayang({ tombol, judul, kanan, children }: { tombol: (buka: () => void, terbuka: boolean) => ReactNode; judul: string; kanan?: boolean; children: (tutup: () => void) => ReactNode }) {
  const [buka, setBuka] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!buka) return;
    const luar = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setBuka(false);
    };
    document.addEventListener('mousedown', luar);
    return () => document.removeEventListener('mousedown', luar);
  }, [buka]);
  return (
    <div
      ref={ref}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && buka) {
          e.stopPropagation();
          setBuka(false);
        }
      }}
    >
      {tombol(() => setBuka((b) => !b), buka)}
      {buka && (
        <div
          role="dialog"
          aria-label={judul}
          className={`absolute top-full z-30 mt-1 w-[min(26rem,calc(100vw-2.5rem))] rounded-xl border border-slate-200 bg-white p-3 shadow-xl ${kanan ? 'right-0' : 'left-0'}`}
        >
          {children(() => setBuka(false))}
        </div>
      )}
    </div>
  );
}

const kelasAlat = (aktif = false) =>
  `inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-lg px-2 text-sm font-semibold ${aktif ? 'bg-navy-light text-navy' : 'text-slate-700 hover:bg-white hover:text-navy'}`;

// Tombol alat tidak mengambil fokus (preventDefault saat mousedown), jadi kursor dan pilihan di kolom teks tetap terlihat.
const jagaFokus = (e: React.MouseEvent) => e.preventDefault();

export function PaletRumus({ onPilih, kecil }: { onPilih: (c: CuplikanRumus) => void; kecil?: boolean }) {
  return (
    <Melayang
      judul="Sisipkan rumus"
      kanan={kecil}
      tombol={(buka, terbuka) => (
        <button
          type="button"
          onMouseDown={jagaFokus}
          onClick={buka}
          className={
            kecil
              ? `flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${terbuka ? 'border-navy bg-navy-light text-navy' : 'border-slate-300 bg-white text-slate-700 hover:border-navy hover:text-navy'}`
              : kelasAlat(terbuka)
          }
          aria-label="Sisipkan rumus"
          aria-expanded={terbuka}
          title="Sisipkan rumus"
        >
          <Sigma className="h-4 w-4" />
          {!kecil && 'Rumus'}
        </button>
      )}
    >
      {(tutup) => (
        <div className="max-h-[50vh] space-y-2.5 overflow-y-auto">
          {PALET_RUMUS.map((g) => (
            <div key={g.judul}>
              <div className="mb-1 text-xs font-semibold text-slate-500">{g.judul}</div>
              <div className="flex flex-wrap gap-1">
                {g.isi.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onMouseDown={jagaFokus}
                    onClick={() => {
                      onPilih(c);
                      tutup();
                    }}
                    className="flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-200 px-2 py-1 hover:border-navy hover:bg-navy-light"
                    aria-label={c.label}
                    title={c.label}
                  >
                    <span className="teks-kaya pointer-events-none" dangerouslySetInnerHTML={{ __html: htmlRumus(c.tex, false, true) }} />
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="text-xs text-slate-500">Rumus lain bisa diketik langsung di antara tanda $ … $ dengan penulisan LaTeX.</p>
        </div>
      )}
    </Melayang>
  );
}

function PemilihTabel({ onPilih }: { onPilih: (blok: string) => void }) {
  const [baris, setBaris] = useState('2');
  const [kolom, setKolom] = useState('2');
  const [judul, setJudul] = useState(true);
  const angka = (s: string, maks: number) => Math.min(maks, Math.max(1, Math.round(Number(s)) || 1));
  return (
    <Melayang
      judul="Sisipkan tabel"
      tombol={(buka, terbuka) => (
        <button type="button" onMouseDown={jagaFokus} onClick={buka} className={kelasAlat(terbuka)} aria-label="Sisipkan tabel" aria-expanded={terbuka} title="Sisipkan tabel">
          <Table className="h-4 w-4" /> Tabel
        </button>
      )}
    >
      {(tutup) => (
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="label">Baris isi</span>
              <input className="input angka" type="number" min={1} max={20} value={baris} onChange={(e) => setBaris(e.target.value)} />
            </label>
            <label>
              <span className="label">Kolom</span>
              <input className="input angka" type="number" min={1} max={8} value={kolom} onChange={(e) => setKolom(e.target.value)} />
            </label>
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-navy" checked={judul} onChange={(e) => setJudul(e.target.checked)} />
            Baris pertama berisi judul kolom
          </label>
          <button
            type="button"
            className="btn-primer btn-kecil w-full"
            onClick={() => {
              onPilih(templatTabel(angka(baris, 20), angka(kolom, 8), judul));
              tutup();
            }}
          >
            Sisipkan tabel
          </button>
        </div>
      )}
    </Melayang>
  );
}

const CONTOH: [string, string][] = [
  ['Tebal', '**kata penting**'],
  ['Miring', '_istilah asing_'],
  ['Rumus di dalam kalimat', 'Luas lingkaran $L = \\pi r^2$'],
  ['Pecahan dan akar', '$\\frac{3}{4}$ dan $\\sqrt{16} = 4$'],
  ['Rumus di baris sendiri', '$$\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}$$'],
  ['Kimia', '$\\ce{2H2 + O2 -> 2H2O}$'],
  ['Tanda dolar biasa', 'Harga \\$5'],
];

function PanduanFormat() {
  return (
    <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
      <table className="w-full">
        <tbody>
          {CONTOH.map(([nama, tulis]) => (
            <tr key={nama} className="align-top">
              <td className="py-1 pr-3 text-slate-500">{nama}</td>
              <td className="py-1 pr-3">
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-slate-800">{tulis}</code>
              </td>
              <td className="py-1">
                <TeksKaya teks={tulis} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-slate-500">
        Tabel: pakai tombol Tabel, lalu ganti isi selnya. Baris <code className="font-mono">|---|</code> wajib ada agar tabel dikenali. Rumus yang salah tulis
        tampil merah di pratinjau dan ditolak saat paket difinalkan.
      </p>
    </div>
  );
}

function DaftarMasalah({ masalah }: { masalah: string[] }) {
  if (!masalah.length) return null;
  return (
    <ul className="mt-1.5 space-y-0.5 text-xs text-rose-700">
      {masalah.map((m) => (
        <li key={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</li>
      ))}
    </ul>
  );
}

/** Textarea teks soal/pedoman + toolbar (tebal, miring, tabel, rumus) + pratinjau seperti layar siswa. */
export function EditorTeksKaya({ id, value, onChange, placeholder, tinggi = 'min-h-[100px]' }: { id: string; value: string; onChange: (v: string) => void; placeholder?: string; tinggi?: string }) {
  const { ref, pilihan, terapkan } = useTerapkan<HTMLTextAreaElement>(onChange);
  const [panduan, setPanduan] = useState(false);
  const berformat = useMemo(() => adaFormat(value), [value]);
  const masalah = useMemo(() => (berformat ? masalahRumus(value) : []), [berformat, value]);

  const tebal = () => terapkan(sisipkanFormat(value, ...pilihan(), '**', 'teks tebal'));
  const miring = () => terapkan(sisipkanFormat(value, ...pilihan(), '_', 'teks miring'));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-0.5 rounded-t-xl border border-b-0 border-slate-300 bg-slate-50 p-1" role="toolbar" aria-label="Format teks">
        <button type="button" onMouseDown={jagaFokus} onClick={tebal} className={kelasAlat()} aria-label="Tebal" title="Tebal (Ctrl+B)">
          <Bold className="h-4 w-4" />
        </button>
        <button type="button" onMouseDown={jagaFokus} onClick={miring} className={kelasAlat()} aria-label="Miring" title="Miring (Ctrl+I)">
          <Italic className="h-4 w-4" />
        </button>
        <PemilihTabel onPilih={(blok) => terapkan(sisipkanBlok(value, ...pilihan(), blok))} />
        <PaletRumus onPilih={(c) => terapkan(sisipkanRumus(value, ...pilihan(), c))} />
        <button type="button" onClick={() => setPanduan((p) => !p)} className={`ml-auto ${kelasAlat(panduan)}`} aria-expanded={panduan}>
          <CircleHelp className="h-4 w-4" /> Cara menulis
        </button>
      </div>
      <textarea
        ref={ref}
        id={id}
        className={`input rounded-t-none py-2.5 ${tinggi}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
          const k = e.key.toLowerCase();
          if (k === 'b' || k === 'i') {
            e.preventDefault();
            if (k === 'b') tebal();
            else miring();
          }
        }}
        placeholder={placeholder}
      />
      {panduan && <PanduanFormat />}
      {berformat && (
        <div className="mt-2 rounded-xl border border-dashed border-slate-300 bg-white p-3">
          <div className="mb-1 text-xs font-semibold text-slate-500">Pratinjau di layar siswa</div>
          <TeksKaya teks={value} className="whitespace-pre-wrap text-[15px] leading-relaxed" />
          <DaftarMasalah masalah={masalah} />
        </div>
      )}
    </div>
  );
}

/** Isian satu baris (opsi jawaban) + tombol rumus + pratinjau kecil bila berisi format. */
export function InputTeksKaya({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const { ref, pilihan, terapkan } = useTerapkan<HTMLInputElement>(onChange);
  const berformat = useMemo(() => adaFormat(value), [value]);
  const masalah = useMemo(() => (berformat ? masalahRumus(value) : []), [berformat, value]);
  return (
    <div className="min-w-0 flex-1">
      <div className="flex gap-1.5">
        <input ref={ref} className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
        <PaletRumus kecil onPilih={(c) => terapkan(sisipkanRumus(value, ...pilihan(), c))} />
      </div>
      {berformat && (
        <div className="mt-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-sm">
          <TeksKaya teks={value} inline />
          <DaftarMasalah masalah={masalah} />
        </div>
      )}
    </div>
  );
}
