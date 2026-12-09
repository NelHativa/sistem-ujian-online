import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { masalahIsiSoal } from '../src/lib/aturanSoal';
import { bacaBarisSoal, bacaFileSoal, buatTemplatSoal, CONTOH_IMPOR, KOLOM_IMPOR, type SelBaris } from '../src/lib/imporSoal';

const baris = (sel: SelBaris) => bacaBarisSoal(sel, 2);

describe('aturan isi soal (SOAL-08)', () => {
  it('soal lengkap tidak bermasalah', () => {
    expect(masalahIsiSoal({ tipe: 'PG', teks: 'Soal', bobot: 1, opsi: [{ teks: 'a', benar: true }, { teks: 'b', benar: false }] })).toEqual([]);
  });

  it('melaporkan teks kosong, opsi kosong, dan jumlah kunci', () => {
    const opsi = [{ teks: 'a', benar: true }, { teks: '', benar: false }, { teks: 'c', benar: false }];
    expect(masalahIsiSoal({ tipe: 'PGK', teks: ' ', bobot: 1, opsi })).toEqual([
      'teks soal kosong.',
      'ada opsi jawaban yang kosong.',
      'pilihan ganda kompleks perlu minimal dua kunci jawaban.',
    ]);
  });
});

describe('impor soal Excel: baris', () => {
  it('contoh di templat selalu lolos', () => {
    for (const c of CONTOH_IMPOR) expect(baris(c).masalah).toEqual([]);
  });

  it('PG memakai satu huruf kunci; PGK "A, C" dan "AC" berarti sama', () => {
    expect(baris({ Tipe: 'pg', Soal: 'S', 'Opsi A': 'x', 'Opsi B': 'y', Kunci: 'b' }).soal?.opsi).toEqual([
      { teks: 'x', benar: false },
      { teks: 'y', benar: true },
    ]);
    const pgk = (Kunci: string) => baris({ Tipe: 'PGK', Soal: 'S', 'Opsi A': '1', 'Opsi B': '2', 'Opsi C': '3', Kunci }).soal?.opsi;
    expect(pgk('A, C')).toEqual(pgk('AC'));
    expect(pgk('A;C')?.filter((o) => o.benar).map((o) => o.teks)).toEqual(['1', '3']);
  });

  it('BS memakai opsi Benar/Salah tetap; ESAI tanpa opsi, dengan pedoman', () => {
    expect(baris({ Tipe: 'Benar/Salah', Soal: 'S', Kunci: 'salah' }).soal?.opsi).toEqual([
      { teks: 'Benar', benar: false },
      { teks: 'Salah', benar: true },
    ]);
    const esai = baris({ Tipe: 'esai', Soal: 'S', 'Opsi A': 'diabaikan', Kunci: 'X', Bobot: '4', Hitungan: 'ya', 'Pedoman esai': 'P' });
    expect(esai.soal).toEqual({ tipe: 'ESAI', teks: 'S', bobot: 4, hitungan: true, pedoman: 'P', opsi: [] });
  });

  it('bobot kosong berarti 1; bobot pecahan atau di luar 1–100 dan isian Hitungan asing ditolak', () => {
    expect(baris({ Tipe: 'ESAI', Soal: 'S' }).soal?.bobot).toBe(1);
    expect(baris({ Tipe: 'ESAI', Soal: 'S', Bobot: '1.5' }).masalah).toContain('bobot harus bilangan bulat 1–100.');
    expect(baris({ Tipe: 'ESAI', Soal: 'S', Bobot: '0' }).masalah).toContain('bobot harus bilangan bulat 1–100.');
    expect(baris({ Tipe: 'ESAI', Soal: 'S', Hitungan: 'mungkin' }).masalah).toContain('kolom Hitungan diisi Ya atau Tidak.');
  });

  it('tipe asing, kunci ke opsi kosong, opsi bolong, dan dua kunci PG ditolak beserta alasannya', () => {
    expect(baris({ Tipe: 'Isian', Soal: 'S' }).masalah).toEqual(['tipe harus PG, PGK, BS, atau ESAI.']);
    const kunciAsing = baris({ Tipe: 'PG', Soal: 'S', 'Opsi A': 'x', 'Opsi B': 'y', Kunci: 'D' });
    expect(kunciAsing.soal).toBeNull();
    expect(kunciAsing.masalah).toContain('kunci D tidak menunjuk opsi yang terisi.');
    expect(baris({ Tipe: 'PG', Soal: 'S', 'Opsi A': 'x', 'Opsi C': 'z', Kunci: 'A' }).masalah).toContain('ada opsi jawaban yang kosong.');
    expect(baris({ Tipe: 'PG', Soal: 'S', 'Opsi A': 'x', 'Opsi B': 'y', Kunci: 'A,B' }).masalah).toContain('pilih tepat satu kunci jawaban.');
    expect(baris({ Tipe: 'PG', Soal: ' ', 'Opsi A': 'x', 'Opsi B': 'y', Kunci: 'A' }).masalah).toContain('teks soal kosong.');
  });
});

describe('impor soal Excel: berkas', () => {
  const buatBerkas = async (isi: (string | number)[][], lembar = 'Soal') => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(lembar);
    for (const r of isi) ws.addRow(r);
    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  };

  it('templat kosong terbaca tanpa galat format, tetapi belum berisi soal', async () => {
    expect(await bacaFileSoal(await buatTemplatSoal())).toEqual({ galat: 'Belum ada soal yang diisi di lembar "Soal".' });
  });

  it('lembar Contoh di templat bisa disalin ke lembar Soal dan seluruhnya lolos', async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await buatTemplatSoal());
    const contoh = wb.getWorksheet('Contoh');
    const isi: string[][] = [];
    contoh?.eachRow((row) => isi.push(KOLOM_IMPOR.map((_, i) => String(row.getCell(i + 1).value ?? ''))));
    const h = await bacaFileSoal(await buatBerkas(isi));
    if ('galat' in h) throw new Error(h.galat);
    expect(h.baris).toHaveLength(CONTOH_IMPOR.length);
    expect(h.baris.every((b) => b.soal)).toBe(true);
  });

  it('melewati baris kosong, membaca angka asli Excel, dan nomor baris sesuai Excel', async () => {
    const isi: (string | number)[][] = [[...KOLOM_IMPOR], ...CONTOH_IMPOR.map((c) => KOLOM_IMPOR.map((k) => c[k] ?? ''))];
    isi.splice(2, 0, []);
    isi.push(['5', 'PG', 'Hasil 2 + 2 = ...', 3, 4, 5, '', '', 'B', 2]);
    const h = await bacaFileSoal(await buatBerkas(isi));
    if ('galat' in h) throw new Error(h.galat);
    expect(h.baris.map((b) => b.baris)).toEqual([2, 4, 5, 6, 7]);
    expect(h.baris.every((b) => b.soal)).toBe(true);
    expect(h.baris.at(-1)?.soal?.opsi.map((o) => o.teks)).toEqual(['3', '4', '5']);
  });

  it('kolom wajib hilang atau berkas bukan .xlsx memberi galat yang jelas', async () => {
    expect(await bacaFileSoal(await buatBerkas([['Nama', 'Kelas']]))).toEqual({
      galat: 'Kolom Tipe dan Soal tidak ditemukan di baris pertama lembar "Soal". Pakai templat dari aplikasi.',
    });
    expect('galat' in (await bacaFileSoal(new TextEncoder().encode('bukan berkas excel').buffer as ArrayBuffer))).toBe(true);
  });
});
