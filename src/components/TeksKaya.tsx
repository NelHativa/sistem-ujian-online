// Penampil teks kaya soal: **tebal**, _miring_, tabel, dan rumus $...$ (aturan penulisan di src/lib/teksKaya.ts).
// Tanpa 'use client' agar bisa dipakai server component (rumus dirender di server) maupun client component (layar ujian, pratinjau).
// Hanya HTML buatan KaTeX yang disisipkan langsung; teks guru selalu lewat React sehingga ter-escape.
import 'katex/dist/katex.min.css';
import { Fragment, type ReactNode } from 'react';
import { htmlRumus } from '@/lib/rumus';
import { uraiInline, uraiTeksKaya, type Blok, type Inline } from '@/lib/teksKaya';

const RATA = { kiri: 'left', tengah: 'center', kanan: 'right' } as const;

type Gaya = { ringkas?: boolean; besar?: boolean };

function tampilInline(isi: Inline[], gaya: Gaya): ReactNode {
  return isi.map((n, i) => {
    if (n.jenis === 'teks') return <Fragment key={i}>{n.isi}</Fragment>;
    if (n.jenis === 'tebal') return <strong key={i}>{tampilInline(n.isi, gaya)}</strong>;
    if (n.jenis === 'miring') return <em key={i}>{tampilInline(n.isi, gaya)}</em>;
    return <span key={i} dangerouslySetInnerHTML={{ __html: htmlRumus(n.tex, n.blok && !gaya.ringkas, gaya.besar) }} />;
  });
}

function Tabel({ blok }: { blok: Extract<Blok, { jenis: 'tabel' }> }) {
  const rata = (k: number) => {
    const p = blok.perataan[k];
    return p ? { textAlign: RATA[p] } : undefined;
  };
  return (
    <div className="max-w-full overflow-x-auto">
      <table className="teks-kaya-tabel">
        {blok.judul && (
          <thead>
            <tr>
              {blok.judul.map((sel, k) => (
                <th key={k} style={rata(k)}>
                  {tampilInline(sel, {})}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {blok.baris.map((baris, b) => (
            <tr key={b}>
              {baris.map((sel, k) => (
                <td key={k} style={rata(k)}>
                  {tampilInline(sel, {})}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * - bawaan: paragraf dan tabel dalam <div>; beri `whitespace-pre-wrap` lewat className agar baris baru tampil seperti teks biasa.
 * - `inline`: satu <span> tanpa tabel, untuk opsi jawaban. Rumusnya berukuran tampilan (\displaystyle) agar pecahan terbaca di HP.
 * - `ringkas`: cuplikan satu alur (tabel menjadi "[tabel]", rumus blok tampil di dalam baris), untuk daftar yang dipotong line-clamp.
 */
export function TeksKaya({ teks, inline = false, ringkas = false, className = '' }: { teks: string; inline?: boolean; ringkas?: boolean; className?: string }) {
  const kelas = `teks-kaya ${className}`.trim();
  if (inline) return <span className={kelas}>{tampilInline(uraiInline(teks), { besar: true })}</span>;
  const blok = uraiTeksKaya(teks);
  if (ringkas) {
    return (
      <div className={kelas}>
        {blok.map((b, i) => (
          <Fragment key={i}>
            {i > 0 && ' '}
            {b.jenis === 'paragraf' ? tampilInline(b.isi, { ringkas: true }) : <em className="text-slate-500">[tabel]</em>}
          </Fragment>
        ))}
      </div>
    );
  }
  return (
    <div className={kelas}>
      {blok.map((b, i) => (b.jenis === 'paragraf' ? <div key={i}>{tampilInline(b.isi, {})}</div> : <Tabel key={i} blok={b} />))}
    </div>
  );
}
