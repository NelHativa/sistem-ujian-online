// Isi palet tombol rumus di editor soal. ‹…› menandai isian contoh yang langsung terpilih setelah disisipkan, supaya guru bisa langsung
// mengetik (mis. Pecahan → $\frac{a}{b}$ dengan "a" terpilih). Teks yang sedang dipilih guru mengisi bagian itu.
import type { CuplikanRumus } from './teksKaya';

export type TombolRumus = CuplikanRumus & { label: string };

export function cuplikan(sumber: string): CuplikanRumus {
  const a = sumber.indexOf('‹');
  const b = sumber.indexOf('›');
  if (a === -1 || b < a) return { tex: sumber };
  return { tex: sumber.slice(0, a) + sumber.slice(a + 1, b) + sumber.slice(b + 1), pilih: [a, b - 1] };
}

const tombol = (label: string, sumber: string): TombolRumus => ({ label, ...cuplikan(sumber) });

export const PALET_RUMUS: { judul: string; isi: TombolRumus[] }[] = [
  {
    judul: 'Dasar',
    isi: [
      tombol('Pecahan', '\\frac{‹a›}{b}'),
      tombol('Pecahan besar', '\\dfrac{‹a›}{b}'),
      tombol('Akar', '\\sqrt{‹x›}'),
      tombol('Akar pangkat n', '\\sqrt[n]{‹x›}'),
      tombol('Pangkat', '‹x›^{2}'),
      tombol('Indeks bawah', '‹x›_{1}'),
      tombol('Kali', '\\times'),
      tombol('Bagi', '\\div'),
      tombol('Titik kali', '\\cdot'),
      tombol('Plus minus', '\\pm'),
      tombol('Kurung besar', '\\left( ‹x› \\right)'),
    ],
  },
  {
    judul: 'Perbandingan',
    isi: [
      tombol('Kurang dari atau sama dengan', '\\le'),
      tombol('Lebih dari atau sama dengan', '\\ge'),
      tombol('Tidak sama dengan', '\\ne'),
      tombol('Kira-kira', '\\approx'),
      tombol('Sebanding', '\\sim'),
    ],
  },
  {
    judul: 'Simbol',
    isi: [
      tombol('Pi', '\\pi'),
      tombol('Derajat', '^{\\circ}'),
      tombol('Alfa', '\\alpha'),
      tombol('Beta', '\\beta'),
      tombol('Teta', '\\theta'),
      tombol('Delta', '\\Delta'),
      tombol('Tak hingga', '\\infty'),
      tombol('Persen', '\\%'),
    ],
  },
  {
    judul: 'Lanjutan',
    isi: [
      tombol('Logaritma (ᵃlog b)', '{}^{‹a›}\\log b'),
      tombol('Sigma', '\\sum_{i=1}^{n} ‹x_i›'),
      tombol('Integral', '\\int_{a}^{b} ‹f(x)›\\,dx'),
      tombol('Limit', '\\lim_{x \\to 0} ‹f(x)›'),
      tombol('Sinus', '\\sin ‹x›'),
      tombol('Vektor', '\\vec{‹v›}'),
      tombol('Ruas garis', '\\overline{‹AB›}'),
      tombol('Matriks 2×2', '\\begin{pmatrix} ‹a› & b \\\\ c & d \\end{pmatrix}'),
      tombol('Sistem persamaan', '\\begin{cases} ‹x + y = 5› \\\\ x - y = 1 \\end{cases}'),
    ],
  },
  {
    judul: 'Kimia',
    isi: [
      tombol('Rumus kimia', '\\ce{‹H2SO4›}'),
      tombol('Reaksi', '\\ce{‹A + B -> C›}'),
      tombol('Kesetimbangan', '\\ce{‹A <=> B›}'),
      tombol('Ion', '\\ce{‹SO4^2-›}'),
    ],
  },
];
