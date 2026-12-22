/** Keterangan elemen yang diklik, untuk alat komentar UI sementara (lihat KomentarUi.tsx). Hanya jalan di browser. */

const PANJANG_TEKS = 120;

/** Elemen halaman di titik itu, tanpa memperhitungkan alat komentar sendiri. Ikon di dalam tombol atau tautan dianggap tombolnya. */
export function elemenDiTitik(x: number, y: number, alat: Element | null): Element {
  const el = document.elementsFromPoint(x, y).find((e) => !alat?.contains(e)) ?? document.body;
  const ikon = el.closest('svg');
  return ikon ? (ikon.closest('button, a') ?? ikon) : el;
}

/** Selektor CSS yang hanya cocok dengan elemen ini. Minimal tiga tingkat bila tanpa id, supaya letaknya terbaca. */
export function jalurElemen(el: Element): string {
  const bagian: string[] = [];
  for (let e: Element | null = el; e; e = e.parentElement) {
    const tag = e.tagName.toLowerCase();
    // Id buatan useId() React diawali `_` atau `«` dan berubah-ubah, jadi tidak dipakai.
    if (/^[a-z][\w-]*$/i.test(e.id)) return [`${tag}#${e.id}`, ...bagian].join(' > ');
    const sejenis = [...(e.parentElement?.children ?? [])].filter((s) => s.tagName === e.tagName);
    bagian.unshift(sejenis.length > 1 ? `${tag}:nth-of-type(${sejenis.indexOf(e) + 1})` : tag);
    if (bagian.length >= 3 && document.querySelectorAll(bagian.join(' > ')).length === 1) break;
  }
  return bagian.join(' > ');
}

/** Sel password di Data master (judul kolom) dan kartu peserta (judul baris). */
function selPassword(el: Element): boolean {
  const sel = el.closest('td');
  if (!sel) return false;
  const judulKolom = sel.closest('table')?.tHead?.rows[0]?.cells[sel.cellIndex];
  const judulBaris = sel.cellIndex > 0 ? sel.closest('tr')?.cells[0] : null;
  return /password/i.test(`${judulKolom?.textContent} ${judulBaris?.textContent}`);
}

function teksTampil(el: Element): string {
  const simpul = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let teks = '';
  let indukLama: Element | null = null;
  while (teks.length <= PANJANG_TEKS && simpul.nextNode()) {
    const induk = simpul.currentNode.parentElement;
    if (!induk || induk.closest('script, style, textarea, select, [data-komentar-ui]')) continue;
    // Password tidak boleh ikut tertulis ke file yang bisa ter-commit.
    const isi = selPassword(induk) ? '•••' : simpul.currentNode.textContent;
    teks = `${teks}${induk === indukLama ? '' : ' '}${isi}`.replace(/\s+/g, ' ').trimStart();
    indukLama = induk;
  }
  return teks.trim();
}

/** Teks yang terlihat di elemen. Untuk isian dipakai labelnya: nilai yang diketik (password, jawaban) tidak pernah dibaca. */
export function teksElemen(el: Element): string {
  const isian = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
  const label = isian ? el.labels?.[0] : null;
  const atribut = ['aria-label', 'placeholder', 'alt', 'title', 'name'].map((a) => el.getAttribute(a)).find(Boolean);
  const teks = teksTampil(label ?? el) || atribut || '';
  return teks.length > PANJANG_TEKS ? `${teks.slice(0, PANJANG_TEKS - 1)}…` : teks;
}
