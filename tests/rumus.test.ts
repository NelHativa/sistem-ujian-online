import { describe, expect, it } from 'vitest';
import { masalahIsiSoal } from '../src/lib/aturanSoal';
import { cuplikan, PALET_RUMUS } from '../src/lib/paletRumus';
import { galatRumus, htmlRumus, masalahRumus } from '../src/lib/rumus';

describe('rumus (KaTeX)', () => {
  it('rumus yang benar tidak bergalat, termasuk rumus kimia (mhchem)', () => {
    expect(galatRumus('\\frac{1}{2}')).toBeNull();
    expect(galatRumus('\\ce{2H2 + O2 -> 2H2O}')).toBeNull();
  });

  it('galat KaTeX diterjemahkan menjadi pesan berbahasa Indonesia', () => {
    expect(galatRumus('\\frac{1}{2')).toBe('kurung kurawal { } tidak berpasangan');
    expect(galatRumus('\\sqrt{')).toBe('kurung kurawal { } tidak berpasangan');
    expect(galatRumus('x}')).toBe('kurung kurawal { } tidak berpasangan');
    expect(galatRumus('\\sen x')).toBe('perintah \\sen tidak dikenal');
    expect(galatRumus('x^2^3')).toBe('pangkat ganda, beri kurung kurawal, mis. x^{2^3}');
    expect(galatRumus('x_1_2')).toBe('indeks ganda, beri kurung kurawal, mis. x_{1_2}');
    expect(galatRumus('\\left( x')).toBe('\\left tanpa pasangan \\right');
    expect(galatRumus('a & b')).toBe('tanda & hanya dipakai di dalam matriks atau \\begin{...}');
  });

  it('makro yang berulang tanpa akhir dihentikan', () => {
    expect(galatRumus('\\def\\a{\\a}\\a')).toBe('rumus terlalu rumit');
  });

  it('htmlRumus tidak pernah melempar galat: rumus salah tampil sebagai teks galat', () => {
    expect(htmlRumus('\\frac{1}{2', false)).toContain('katex-error');
  });

  it('htmlRumus membedakan rumus di dalam kalimat dan rumus blok', () => {
    expect(htmlRumus('x^2', false)).not.toContain('katex-display');
    expect(htmlRumus('x^2', true)).toContain('katex-display');
  });

  it('mode besar (untuk opsi jawaban) memakai ukuran tampilan agar pecahan terbaca di HP', () => {
    expect(htmlRumus('\\frac{1}{2}', false, true)).toContain('displaystyle="true"');
    expect(htmlRumus('\\frac{1}{2}', false)).not.toContain('displaystyle="true"');
  });

  it('perintah tautan tidak menghasilkan link (trust: false)', () => {
    expect(htmlRumus('\\href{javascript:alert(1)}{x}', false)).not.toMatch(/<a\s|href=/);
  });

  it('masalahRumus menyebut setiap rumus yang salah, dipotong bila panjang', () => {
    expect(masalahRumus('Hitung $\\frac{1}{2$ dan $x^2$')).toEqual(['rumus "\\frac{1}{2" belum benar: kurung kurawal { } tidak berpasangan.']);
    expect(masalahRumus('Tanpa rumus, harga $20')).toEqual([]);
    expect(masalahRumus('$\\sen{abcdefghijklmnopqrstuvwxyz0123456789}$')).toEqual([
      'rumus "\\sen{abcdefghijklmnopqrstuvwxyz012345678…" belum benar: perintah \\sen tidak dikenal.',
    ]);
  });
});

describe('palet tombol rumus', () => {
  it('cuplikan memakai ‹…› sebagai penanda isian yang langsung terpilih', () => {
    expect(cuplikan('\\frac{‹a›}{b}')).toEqual({ tex: '\\frac{a}{b}', pilih: [6, 7] });
    expect(cuplikan('\\pi')).toEqual({ tex: '\\pi' });
  });

  it('setiap tombol palet menghasilkan rumus yang sah', () => {
    const semua = PALET_RUMUS.flatMap((g) => g.isi);
    expect(semua.length).toBeGreaterThan(20);
    for (const c of semua) expect(galatRumus(c.tex), c.label).toBeNull();
    for (const c of semua) expect(htmlRumus(c.tex, false, true), c.label).not.toContain('katex-error');
  });
});

describe('aturan isi soal: rumus', () => {
  it('rumus salah di teks soal atau di opsi membuat soal belum lengkap', () => {
    const opsi = [
      { teks: '$\\sqrt{4}$', benar: true },
      { teks: '$x^2^3$', benar: false },
    ];
    expect(masalahIsiSoal({ tipe: 'PG', teks: 'Nilai $\\frac{1}{2$', bobot: 1, opsi })).toEqual([
      'rumus "\\frac{1}{2" belum benar: kurung kurawal { } tidak berpasangan.',
      'opsi B: rumus "x^2^3" belum benar: pangkat ganda, beri kurung kurawal, mis. x^{2^3}.',
    ]);
  });

  it('soal esai juga diperiksa rumusnya', () => {
    expect(masalahIsiSoal({ tipe: 'ESAI', teks: 'Jelaskan $\\sen x$', bobot: 2, opsi: [] })).toEqual(['rumus "\\sen x" belum benar: perintah \\sen tidak dikenal.']);
  });
});
