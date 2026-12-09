import { describe, expect, it } from 'vitest';
import { adaFormat, dalamRumus, daftarRumus, sisipkanBlok, sisipkanFormat, sisipkanRumus, templatTabel, uraiInline, uraiTeksKaya } from '../src/lib/teksKaya';

const t = (isi: string) => ({ jenis: 'teks', isi });
const r = (tex: string) => ({ jenis: 'rumus', tex, blok: false });
const rb = (tex: string) => ({ jenis: 'rumus', tex, blok: true });
const tebal = (...isi: object[]) => ({ jenis: 'tebal', isi });
const miring = (...isi: object[]) => ({ jenis: 'miring', isi });

describe('teks kaya: teks biasa', () => {
  it('teks tanpa penanda tetap utuh, termasuk baris baru dan spasi ganda', () => {
    expect(uraiTeksKaya('Baris satu\n  Baris  dua')).toEqual([{ jenis: 'paragraf', isi: [t('Baris satu\n  Baris  dua')] }]);
  });

  it('teks kosong tidak menghasilkan blok', () => {
    expect(uraiTeksKaya('')).toEqual([]);
    expect(uraiInline('')).toEqual([]);
  });
});

describe('teks kaya: rumus', () => {
  it('$...$ menjadi rumus di dalam kalimat', () => {
    expect(uraiInline('Luas $\\pi r^2$ cm')).toEqual([t('Luas '), r('\\pi r^2'), t(' cm')]);
  });

  it('tanda dolar untuk uang tidak dianggap rumus', () => {
    expect(uraiInline('Harga $20 dan $30')).toEqual([t('Harga $20 dan $30')]);
    expect(uraiInline('Ongkos 5 $ per lembar')).toEqual([t('Ongkos 5 $ per lembar')]);
    expect(uraiInline('$5 - $3 = $2')).toEqual([t('$5 - $3 = $2')]);
    expect(uraiInline('nilai $a$1')).toEqual([t('nilai $a$1')]);
  });

  it('\\$ menjadi tanda dolar biasa', () => {
    expect(uraiInline('\\$5 dan \\$6')).toEqual([t('$5 dan $6')]);
  });

  it('$$...$$ menjadi rumus blok, boleh lintas baris, dan satu baris baru di kiri-kanannya dibuang', () => {
    expect(uraiInline('Hitung:\n$$\\int_0^1\nx\\,dx$$\nJawab')).toEqual([t('Hitung:'), rb('\\int_0^1\nx\\,dx'), t('Jawab')]);
  });

  it('rumus di dalam kalimat tidak menyeberang baris', () => {
    expect(uraiInline('a $x\ny$ b')).toEqual([t('a $x\ny$ b')]);
  });

  it('isi rumus dibiarkan apa adanya: _ dan * di dalamnya tidak menjadi format', () => {
    expect(uraiInline('$x_1 * y_2$')).toEqual([r('x_1 * y_2')]);
  });

  it('\\$ di dalam rumus tidak menutup rumus', () => {
    expect(uraiInline('$a \\$ b$')).toEqual([r('a \\$ b')]);
  });
});

describe('teks kaya: tebal dan miring', () => {
  it('**tebal** dan _miring_', () => {
    expect(uraiInline('ini **tebal** dan _miring_')).toEqual([t('ini '), tebal(t('tebal')), t(' dan '), miring(t('miring'))]);
  });

  it('boleh bersarang dan berisi rumus', () => {
    expect(uraiInline('**luas _lingkaran_ $\\pi r^2$**')).toEqual([tebal(t('luas '), miring(t('lingkaran')), t(' '), r('\\pi r^2'))]);
  });

  it('garis bawah di tengah kata dan garis isian tetap teks', () => {
    expect(uraiInline('x_1 dan nama_berkas_baru')).toEqual([t('x_1 dan nama_berkas_baru')]);
    expect(uraiInline('Ibu kota Indonesia adalah ____.')).toEqual([t('Ibu kota Indonesia adalah ____.')]);
  });

  it('bintang sebagai tanda kali, atau tiga bintang berderet, tetap teks', () => {
    expect(uraiInline('2 * 3 * 4 = 24 dan 2*3')).toEqual([t('2 * 3 * 4 = 24 dan 2*3')]);
    expect(uraiInline('***a***')).toEqual([t('***a***')]);
  });

  it('penanda tanpa pasangan atau dengan spasi di sisi dalam tetap teks', () => {
    expect(uraiInline('** bukan tebal **')).toEqual([t('** bukan tebal **')]);
    expect(uraiInline('_belum ditutup')).toEqual([t('_belum ditutup')]);
  });

  it('\\* dan \\_ menjadi karakter biasa', () => {
    expect(uraiInline('\\*\\*a\\*\\* \\_b\\_')).toEqual([t('**a** _b_')]);
  });
});

describe('teks kaya: tabel', () => {
  it('baris judul + baris pemisah menjadi tabel berjudul; teks sebelum dan sesudahnya tetap', () => {
    expect(uraiTeksKaya('Perhatikan:\n| Nama | Nilai |\n|---|:-:|\n| Ani | 90 |\nBerapa?')).toEqual([
      { jenis: 'paragraf', isi: [t('Perhatikan:')] },
      { jenis: 'tabel', judul: [[t('Nama')], [t('Nilai')]], baris: [[[t('Ani')], [t('90')]]], perataan: [null, 'tengah'] },
      { jenis: 'paragraf', isi: [t('Berapa?')] },
    ]);
  });

  it('baris pemisah di baris pertama berarti tabel tanpa judul', () => {
    expect(uraiTeksKaya('|:--|--:|\n| a | b |')).toEqual([{ jenis: 'tabel', judul: null, baris: [[[t('a')], [t('b')]]], perataan: ['kiri', 'kanan'] }]);
  });

  it('baris berawalan | tanpa baris pemisah tetap teks biasa', () => {
    expect(uraiTeksKaya('|x| = 3\n|y| = 4')).toEqual([{ jenis: 'paragraf', isi: [t('|x| = 3\n|y| = 4')] }]);
  });

  it('| di dalam rumus dan \\| tidak memisah sel', () => {
    expect(uraiTeksKaya('| a | b |\n|---|---|\n| $|x|$ | 1 \\| 2 |')).toEqual([
      { jenis: 'tabel', judul: [[t('a')], [t('b')]], baris: [[[r('|x|')], [t('1 | 2')]]], perataan: [null, null] },
    ]);
  });

  it('baris yang kurang sel dilengkapi sel kosong', () => {
    expect(uraiTeksKaya('| a | b | c |\n|---|---|---|\n| 1 |')).toEqual([
      { jenis: 'tabel', judul: [[t('a')], [t('b')], [t('c')]], baris: [[[t('1')], [], []]], perataan: [null, null, null] },
    ]);
  });
});

describe('teks kaya: daftar rumus dan deteksi format', () => {
  it('mengumpulkan semua rumus, termasuk di dalam teks tebal dan tabel', () => {
    expect(daftarRumus('**$a$** dan\n| $b$ |\n|---|\n| $$c$$ |')).toEqual([
      { tex: 'a', blok: false },
      { tex: 'b', blok: false },
      { tex: 'c', blok: true },
    ]);
  });

  it('adaFormat hanya true bila ada penanda yang mengubah tampilan', () => {
    expect(adaFormat('Teks biasa 2 * 3 dan x_1')).toBe(false);
    expect(adaFormat('')).toBe(false);
    expect(adaFormat('Harga \\$5')).toBe(true);
    expect(adaFormat('$x$')).toBe(true);
    expect(adaFormat('| a |\n|---|')).toBe(true);
  });
});

describe('teks kaya: bantuan toolbar', () => {
  it('dalamRumus mengenali kursor di antara $ pembuka dan penutup', () => {
    const s = 'a $x+1$ b';
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((p) => dalamRumus(s, p))).toEqual([false, false, false, true, true, true, true, false, false]);
    expect(dalamRumus('Harga $20 dan $30', 8)).toBe(false);
  });

  it('sisipkanFormat membungkus pilihan (spasi di tepinya dibiarkan di luar), atau menyisipkan contoh yang langsung terpilih', () => {
    expect(sisipkanFormat('abc def', 4, 7, '**', 'teks tebal')).toEqual({ teks: 'abc **def**', mulai: 6, akhir: 9 });
    expect(sisipkanFormat('a b c', 1, 4, '**', 'teks tebal')).toEqual({ teks: 'a **b** c', mulai: 4, akhir: 5 });
    expect(sisipkanFormat('abc ', 4, 4, '_', 'teks miring')).toEqual({ teks: 'abc _teks miring_', mulai: 5, akhir: 16 });
  });

  it('sisipkanRumus menambah $...$ di luar rumus dan memilih isian contoh', () => {
    expect(sisipkanRumus('x = ', 4, 4, { tex: '\\frac{a}{b}', pilih: [6, 7] })).toEqual({ teks: 'x = $\\frac{a}{b}$', mulai: 11, akhir: 12 });
    expect(sisipkanRumus('Luas = ', 7, 7, { tex: '\\pi' })).toEqual({ teks: 'Luas = $\\pi$', mulai: 12, akhir: 12 });
  });

  it('sisipkanRumus memasukkan teks terpilih ke dalam templat', () => {
    expect(sisipkanRumus('akar x+1', 5, 8, { tex: '\\sqrt{x}', pilih: [6, 7] })).toEqual({ teks: 'akar $\\sqrt{x+1}$', mulai: 12, akhir: 15 });
  });

  it('sisipkanRumus tanpa $ bila kursor sudah di dalam rumus, dan memberi spasi agar perintah tidak menempel ke huruf', () => {
    expect(sisipkanRumus('$x + y$', 5, 5, { tex: '\\pi' })).toEqual({ teks: '$x + \\pi y$', mulai: 9, akhir: 9 });
  });

  it('templat tabel bisa diurai kembali menjadi tabel', () => {
    expect(templatTabel(2, 2, true)).toBe('| Kolom 1 | Kolom 2 |\n|---|---|\n| isi | isi |\n| isi | isi |');
    expect(templatTabel(1, 2, false)).toBe('|---|---|\n| isi | isi |');
    expect(uraiTeksKaya(templatTabel(1, 3, true))).toEqual([
      { jenis: 'tabel', judul: [[t('Kolom 1')], [t('Kolom 2')], [t('Kolom 3')]], baris: [[[t('isi')], [t('isi')], [t('isi')]]], perataan: [null, null, null] },
    ]);
  });

  it('sisipkanBlok menaruh tabel di baris sendiri dan memilih isi sel pertama', () => {
    expect(sisipkanBlok('Data:', 5, 5, templatTabel(1, 2, true))).toEqual({ teks: 'Data:\n| Kolom 1 | Kolom 2 |\n|---|---|\n| isi | isi |', mulai: 8, akhir: 15 });
    expect(sisipkanBlok('ab', 1, 1, templatTabel(1, 1, false))).toEqual({ teks: 'a\n|---|\n| isi |\nb', mulai: 10, akhir: 13 });
  });
});
