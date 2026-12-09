// Teks kaya untuk soal, opsi, dan pedoman: **tebal**, _miring_, tabel berpipa, dan rumus $...$ / $$...$$ (dirender KaTeX di rumus.ts).
// Belum ada kode PRD untuk editor rumus; rujukannya docs/PEMBAGIAN-TUGAS.md (Gusti #3) dan docs/ROADMAP-VERSI-FULL.md 1.2.
// Disimpan sebagai teks biasa di kolom yang sudah ada (tanpa ubah skema). Modul ini murni: tidak menyentuh DOM, React, atau KaTeX,
// dan tidak pernah menghasilkan HTML, jadi teks guru tidak bisa menyisipkan skrip.
//
// Aturan pengenalan sengaja ketat agar teks lama tidak berubah tampilan:
// - $ pembuka harus langsung diikuti non-spasi; $ penutup harus didahului non-spasi dan tidak diikuti angka ("$20 dan $30" bukan rumus).
//   Rumus $...$ tidak menyeberang baris; $$...$$ boleh. \$ menulis tanda dolar biasa.
// - ** dan _ harus menempel ke isinya. _ di tengah kata (x_1, nama_berkas) dan deretan ___ (garis isian) tetap teks; * tunggal tetap teks.
// - Tabel hanya dikenali bila ada baris pemisah |---| di baris pertama (tanpa judul) atau kedua (baris pertama = judul).

export type Inline =
  | { jenis: 'teks'; isi: string }
  | { jenis: 'tebal'; isi: Inline[] }
  | { jenis: 'miring'; isi: Inline[] }
  | { jenis: 'rumus'; tex: string; blok: boolean };

export type Perataan = 'kiri' | 'tengah' | 'kanan' | null;

export type Blok =
  | { jenis: 'paragraf'; isi: Inline[] }
  | { jenis: 'tabel'; judul: Inline[][] | null; baris: Inline[][][]; perataan: Perataan[] };

type Penanda = { j: 'penanda'; d: '**' | '_'; buka: boolean; tutup: boolean };
type Token = { j: 'teks'; isi: string } | { j: 'rumus'; tex: string; blok: boolean; mulai: number; akhir: number } | Penanda;

const BISA_DILOLOSKAN = new Set(['$', '*', '_', '|']);
const SPASI = /\s/;
const HURUF_ANGKA = /[\p{L}\p{N}]/u;

const spasi = (c: string | undefined) => c !== undefined && SPASI.test(c);
const hurufAngka = (c: string | undefined) => c !== undefined && HURUF_ANGKA.test(c);

/** Indeks $ penutup rumus satu baris yang dibuka tepat sebelum `j`, atau -1. */
function penutupRumus(s: string, j: number) {
  if (s[j] === undefined || spasi(s[j])) return -1;
  for (let k = j; k < s.length; k++) {
    const c = s[k];
    if (c === '\n') return -1;
    if (c === '\\') {
      k++;
      continue;
    }
    if (c === '$') return !spasi(s[k - 1]) && !/[0-9]/.test(s[k + 1] ?? '') ? k : -1;
  }
  return -1;
}

/** Indeks $$ penutup rumus blok yang dibuka tepat sebelum `j`, atau -1. */
function penutupRumusBlok(s: string, j: number) {
  for (let k = j; k < s.length - 1; k++) {
    if (s[k] === '\\') k++;
    else if (s[k] === '$' && s[k + 1] === '$') return k;
  }
  return -1;
}

/** Tahap 1: pecah teks menjadi potongan teks, rumus (dengan posisinya), dan calon penanda tebal/miring. */
function pindai(s: string): Token[] {
  const hasil: Token[] = [];
  let teks = '';
  const simpanTeks = () => {
    if (teks) hasil.push({ j: 'teks', isi: teks });
    teks = '';
  };
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '\\' && BISA_DILOLOSKAN.has(s[i + 1] ?? '')) {
      teks += s[i + 1];
      i += 2;
    } else if (c === '$' && s[i + 1] === '$') {
      const akhir = penutupRumusBlok(s, i + 2);
      const tex = akhir === -1 ? '' : s.slice(i + 2, akhir).trim();
      if (tex) {
        simpanTeks();
        hasil.push({ j: 'rumus', tex, blok: true, mulai: i, akhir: akhir + 2 });
        i = akhir + 2;
      } else {
        teks += '$$';
        i += 2;
      }
    } else if (c === '$') {
      const akhir = penutupRumus(s, i + 1);
      if (akhir === -1) {
        teks += '$';
        i++;
      } else {
        simpanTeks();
        hasil.push({ j: 'rumus', tex: s.slice(i + 1, akhir), blok: false, mulai: i, akhir: akhir + 1 });
        i = akhir + 1;
      }
    } else if (c === '*' || c === '_') {
      let n = i;
      while (s[n] === c) n++;
      const panjang = n - i;
      if ((c === '*' && panjang !== 2) || (c === '_' && panjang !== 1)) {
        teks += s.slice(i, n);
      } else {
        const sebelum = s[i - 1];
        const sesudah = s[n];
        const buka = sesudah !== undefined && !spasi(sesudah) && (c === '*' || !hurufAngka(sebelum));
        const tutup = sebelum !== undefined && !spasi(sebelum) && (c === '*' || !hurufAngka(sesudah));
        simpanTeks();
        hasil.push({ j: 'penanda', d: c === '*' ? '**' : '_', buka, tutup });
      }
      i = n;
    } else {
      teks += c;
      i++;
    }
  }
  simpanTeks();
  return hasil;
}

/** Ubah penanda yang tidak berpasangan menjadi teks, lalu gabungkan potongan teks yang bersebelahan. */
function rapikan(simpul: (Inline | Penanda)[]): Inline[] {
  const hasil: Inline[] = [];
  for (const s of simpul) {
    const n: Inline = 'j' in s ? { jenis: 'teks', isi: s.d } : s;
    const akhir = hasil[hasil.length - 1];
    if (n.jenis === 'teks' && akhir?.jenis === 'teks') akhir.isi += n.isi;
    else if (n.jenis !== 'teks' || n.isi) hasil.push(n);
  }
  return hasil;
}

/** Tahap 2: pasangkan penanda tebal/miring (penutup mencari pembuka sejenis terdekat; pembuka lain di antaranya jadi teks). */
function susun(token: Token[]): Inline[] {
  const hasil: (Inline | Penanda)[] = [];
  const pembuka: number[] = [];
  for (const tok of token) {
    if (tok.j === 'teks') hasil.push({ jenis: 'teks', isi: tok.isi });
    else if (tok.j === 'rumus') hasil.push({ jenis: 'rumus', tex: tok.tex, blok: tok.blok });
    else {
      // Loop manual, bukan findLastIndex: modul ini ikut ke HP siswa yang browsernya bisa sudah lama.
      let pos = -1;
      if (tok.tutup) for (let k = pembuka.length - 1; k >= 0 && pos === -1; k--) if ((hasil[pembuka[k]] as Penanda).d === tok.d) pos = k;
      if (pos !== -1) {
        const awal = pembuka[pos];
        pembuka.length = pos;
        const isi = rapikan(hasil.splice(awal + 1));
        hasil.pop();
        hasil.push({ jenis: tok.d === '**' ? 'tebal' : 'miring', isi });
      } else if (tok.buka) {
        pembuka.push(hasil.length);
        hasil.push(tok);
      } else hasil.push({ jenis: 'teks', isi: tok.d });
    }
  }
  return rapikan(hasil);
}

/** Rumus blok tampil di barisnya sendiri, jadi satu baris baru di kiri dan kanannya dibuang agar tidak ada baris kosong ganda. */
function rapikanSekitarRumusBlok(isi: Inline[]): Inline[] {
  isi.forEach((n, k) => {
    if (n.jenis !== 'rumus' || !n.blok) return;
    const kiri = isi[k - 1];
    const kanan = isi[k + 1];
    if (kiri?.jenis === 'teks' && kiri.isi.endsWith('\n')) kiri.isi = kiri.isi.slice(0, -1);
    if (kanan?.jenis === 'teks' && kanan.isi.startsWith('\n')) kanan.isi = kanan.isi.slice(1);
  });
  return isi.filter((n) => n.jenis !== 'teks' || n.isi);
}

/** Urai teks satu paragraf (tanpa tabel): teks, tebal, miring, rumus. Baris baru dipertahankan di dalam teks. */
export function uraiInline(teks: string): Inline[] {
  return rapikanSekitarRumusBlok(susun(pindai(teks)));
}

function pisahSel(baris: string): string[] {
  let s = baris.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const sel: string[] = [];
  let kini = '';
  let dalamRumus = false;
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (c === '\\' && k + 1 < s.length) {
      // Pelolosan dibiarkan utuh: \| di luar rumus menjadi | saat sel diurai, di dalam rumus tetap perintah TeX.
      kini += c + s[k + 1];
      k++;
      continue;
    }
    if (c === '$') dalamRumus = !dalamRumus;
    if (c === '|' && !dalamRumus) {
      sel.push(kini.trim());
      kini = '';
    } else kini += c;
  }
  sel.push(kini.trim());
  return sel;
}

const barisPemisah = (sel: string[]) => sel.every((c) => /^:?-+:?$/.test(c));

function perataanDari(c: string | undefined): Perataan {
  if (!c) return null;
  const kiri = c.startsWith(':');
  const kanan = c.endsWith(':');
  return kiri && kanan ? 'tengah' : kanan ? 'kanan' : kiri ? 'kiri' : null;
}

function jadikanTabel(baris: string[]): Blok | null {
  if (baris.length < 2) return null;
  const sel = baris.map(pisahSel);
  const tanpaJudul = barisPemisah(sel[0]);
  if (!tanpaJudul && !barisPemisah(sel[1])) return null;
  const pemisah = tanpaJudul ? sel[0] : sel[1];
  const judul = tanpaJudul ? null : sel[0];
  const isi = sel.slice(tanpaJudul ? 1 : 2);
  const kolom = Math.max(pemisah.length, judul?.length ?? 0, ...isi.map((b) => b.length));
  const lengkapi = (b: string[]) => Array.from({ length: kolom }, (_, k) => uraiInline(b[k] ?? ''));
  return {
    jenis: 'tabel',
    judul: judul ? lengkapi(judul) : null,
    baris: isi.map(lengkapi),
    perataan: Array.from({ length: kolom }, (_, k) => perataanDari(pemisah[k])),
  };
}

const awalTabel = (baris: string) => baris.trimStart().startsWith('|');

/** Urai teks lengkap menjadi paragraf dan tabel. */
export function uraiTeksKaya(teks: string): Blok[] {
  const baris = teks.replace(/\r\n?/g, '\n').split('\n');
  const hasil: Blok[] = [];
  let paragraf: string[] = [];
  const tutupParagraf = () => {
    const isi = uraiInline(paragraf.join('\n'));
    if (isi.length) hasil.push({ jenis: 'paragraf', isi });
    paragraf = [];
  };
  for (let i = 0; i < baris.length; ) {
    if (!awalTabel(baris[i])) {
      paragraf.push(baris[i++]);
      continue;
    }
    let j = i;
    while (j < baris.length && awalTabel(baris[j])) j++;
    const tabel = jadikanTabel(baris.slice(i, j));
    if (tabel) {
      tutupParagraf();
      hasil.push(tabel);
    } else paragraf.push(...baris.slice(i, j));
    i = j;
  }
  tutupParagraf();
  return hasil;
}

/** Semua rumus di dalam teks (termasuk di sel tabel), untuk diperiksa sebelum paket difinalkan. */
export function daftarRumus(teks: string): { tex: string; blok: boolean }[] {
  const hasil: { tex: string; blok: boolean }[] = [];
  const jelajah = (isi: Inline[]) => {
    for (const n of isi) {
      if (n.jenis === 'rumus') hasil.push({ tex: n.tex, blok: n.blok });
      else if (n.jenis !== 'teks') jelajah(n.isi);
    }
  };
  for (const b of uraiTeksKaya(teks)) {
    if (b.jenis === 'paragraf') jelajah(b.isi);
    else [...(b.judul ?? []), ...b.baris.flat()].forEach(jelajah);
  }
  return hasil;
}

/** True bila tampilan teks berbeda dari teks mentahnya (ada format, rumus, tabel, atau pelolosan). */
export function adaFormat(teks: string): boolean {
  const blok = uraiTeksKaya(teks);
  if (blok.length === 0) return false;
  const [b] = blok;
  if (blok.length > 1 || b.jenis !== 'paragraf') return true;
  return !(b.isi.length === 1 && b.isi[0].jenis === 'teks' && b.isi[0].isi === teks.replace(/\r\n?/g, '\n'));
}

/** True bila `posisi` (kursor) berada di antara penanda pembuka dan penutup sebuah rumus. */
export function dalamRumus(teks: string, posisi: number): boolean {
  return pindai(teks).some((tok) => {
    if (tok.j !== 'rumus') return false;
    const d = tok.blok ? 2 : 1;
    return posisi >= tok.mulai + d && posisi <= tok.akhir - d;
  });
}

// ---- Bantuan toolbar editor: hasilnya teks baru beserta rentang yang dipilih sesudah penyisipan. ----

export type HasilSisip = { teks: string; mulai: number; akhir: number };

/** Bungkus pilihan dengan penanda (** atau _). Spasi di tepi pilihan dibiarkan di luar; tanpa pilihan, sisipkan contoh terpilih. */
export function sisipkanFormat(teks: string, mulai: number, akhir: number, penanda: string, contoh: string): HasilSisip {
  const pilihan = teks.slice(mulai, akhir);
  const inti = pilihan.trim() ? pilihan.trim() : contoh;
  const kiri = pilihan.trim() ? pilihan.slice(0, pilihan.indexOf(inti)) : '';
  const kanan = pilihan.trim() ? pilihan.slice(kiri.length + inti.length) : '';
  const awal = mulai + kiri.length + penanda.length;
  return { teks: teks.slice(0, mulai) + kiri + penanda + inti + penanda + kanan + teks.slice(akhir), mulai: awal, akhir: awal + inti.length };
}

export type CuplikanRumus = { tex: string; pilih?: [number, number] };

/**
 * Sisipkan cuplikan TeX. Di luar rumus dibungkus $...$; di dalam rumus disisipkan apa adanya (diberi spasi bila perintahnya
 * akan menempel ke huruf sesudahnya, mis. \pi + y). Teks terpilih mengisi bagian `pilih` dari templat, mis. \sqrt{x} → \sqrt{x+1}.
 */
export function sisipkanRumus(teks: string, mulai: number, akhir: number, { tex, pilih }: CuplikanRumus): HasilSisip {
  const pilihan = teks.slice(mulai, akhir);
  let isi = tex;
  let rentang = pilih ?? null;
  if (pilihan && pilih) {
    isi = tex.slice(0, pilih[0]) + pilihan + tex.slice(pilih[1]);
    rentang = [pilih[0], pilih[0] + pilihan.length];
  }
  const dalam = dalamRumus(teks, mulai);
  if (dalam && /\\[a-zA-Z]+$/.test(isi) && /[a-zA-Z]/.test(teks[akhir] ?? '')) isi += ' ';
  const sisip = dalam ? isi : `$${isi}$`;
  const awal = mulai + (dalam ? 0 : 1);
  const [a, b] = rentang ? [awal + rentang[0], awal + rentang[1]] : [mulai + sisip.length, mulai + sisip.length];
  return { teks: teks.slice(0, mulai) + sisip + teks.slice(akhir), mulai: a, akhir: b };
}

/** Templat tabel: `barisIsi` baris isi × `kolom` kolom, dengan atau tanpa baris judul. */
export function templatTabel(barisIsi: number, kolom: number, judul: boolean): string {
  const baris = (isi: (k: number) => string) => `| ${Array.from({ length: kolom }, (_, k) => isi(k)).join(' | ')} |`;
  return [
    ...(judul ? [baris((k) => `Kolom ${k + 1}`)] : []),
    `|${Array.from({ length: kolom }, () => '---').join('|')}|`,
    ...Array.from({ length: barisIsi }, () => baris(() => 'isi')),
  ].join('\n');
}

/** Sisipkan blok (tabel) di barisnya sendiri, lalu pilih isi sel pertama agar guru bisa langsung mengetik. */
export function sisipkanBlok(teks: string, mulai: number, akhir: number, blok: string): HasilSisip {
  const depan = mulai > 0 && teks[mulai - 1] !== '\n' ? '\n' : '';
  const belakang = akhir < teks.length && teks[akhir] !== '\n' ? '\n' : '';
  const awal = mulai + depan.length;
  let posisi = awal + blok.length;
  let panjang = 0;
  let offset = 0;
  for (const baris of blok.split('\n')) {
    const [sel] = pisahSel(baris);
    if (sel && !barisPemisah([sel])) {
      posisi = awal + offset + baris.indexOf(sel);
      panjang = sel.length;
      break;
    }
    offset += baris.length + 1;
  }
  return { teks: teks.slice(0, mulai) + depan + blok + belakang + teks.slice(akhir), mulai: posisi, akhir: posisi + panjang };
}
