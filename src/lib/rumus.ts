// Rumus soal dengan KaTeX, dibundel dari npm (font dan CSS ikut build, tanpa CDN). Dipakai penampil (TeksKaya) dan validasi Final/impor.
// Belum ada kode PRD untuk editor rumus; rujukannya docs/PEMBAGIAN-TUGAS.md (Gusti #3).
// trust: false mematikan \href, \url, \includegraphics, dan \html*; maxExpand menghentikan makro berulang (\def) agar tidak membuat macet.
import katex from 'katex';
import 'katex/contrib/mhchem';
import { daftarRumus } from './teksKaya';

const OPSI = { strict: 'ignore', trust: false, maxExpand: 500, maxSize: 20 } as const;

const simpanan = new Map<string, string>();

const lolosHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * HTML KaTeX untuk satu rumus. Tidak pernah melempar galat: rumus salah tampil sebagai teks galat (merah) agar halaman tetap jalan.
 * `besar`: rumus di dalam baris memakai ukuran tampilan (\displaystyle), dipakai untuk opsi jawaban agar pecahan tidak mengecil di HP.
 */
export function htmlRumus(tex: string, blok: boolean, besar = false): string {
  const kunci = `${blok ? 'B' : besar ? 'D' : 'I'}${tex}`;
  let html = simpanan.get(kunci);
  if (html === undefined) {
    try {
      html = katex.renderToString(besar && !blok ? `\\displaystyle ${tex}` : tex, { ...OPSI, displayMode: blok, throwOnError: false });
    } catch {
      html = `<span class="katex-error">${lolosHtml(tex)}</span>`;
    }
    if (simpanan.size >= 1000) simpanan.clear();
    simpanan.set(kunci, html);
  }
  return html;
}

const PESAN: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^Undefined control sequence: (\\\S+)/, (m) => `perintah ${m[1]} tidak dikenal`],
  [/expected '\}'|got '\}'/i, () => 'kurung kurawal { } tidak berpasangan'],
  [/^Double superscript/, () => 'pangkat ganda, beri kurung kurawal, mis. x^{2^3}'],
  [/^Double subscript/, () => 'indeks ganda, beri kurung kurawal, mis. x_{1_2}'],
  [/Expected '\\right'/, () => '\\left tanpa pasangan \\right'],
  [/got '&'/, () => 'tanda & hanya dipakai di dalam matriks atau \\begin{...}'],
  [/Too many expansions/, () => 'rumus terlalu rumit'],
];

/** Alasan rumus tidak bisa ditampilkan (bahasa Indonesia), atau null bila rumus sah. */
export function galatRumus(tex: string): string | null {
  try {
    katex.renderToString(tex, { ...OPSI, throwOnError: true });
    return null;
  } catch (e) {
    const mentah = e instanceof katex.ParseError ? e.rawMessage : '';
    for (const [pola, pesan] of PESAN) {
      const m = mentah.match(pola);
      if (m) return pesan(m);
    }
    return 'penulisan rumus tidak valid';
  }
}

const potong = (s: string, n = 40) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** Masalah semua rumus di sebuah teks, mis. `rumus "\frac{1}{2" belum benar: kurung kurawal { } tidak berpasangan.` */
export function masalahRumus(teks: string): string[] {
  const masalah: string[] = [];
  for (const { tex } of daftarRumus(teks)) {
    const galat = galatRumus(tex);
    if (galat) masalah.push(`rumus "${potong(tex)}" belum benar: ${galat}.`);
  }
  return masalah;
}
