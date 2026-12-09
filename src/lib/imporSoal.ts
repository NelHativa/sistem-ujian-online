// Impor soal massal dari Excel (templat resmi). Word belum didukung.
// Gambar tidak lewat Excel: guru menambahkannya setelah impor lewat form ubah soal.
import type { TipeSoal } from '@prisma/client';
import ExcelJS from 'exceljs';
import { masalahIsiSoal } from './aturanSoal';

export const KOLOM_IMPOR = ['No', 'Tipe', 'Soal', 'Opsi A', 'Opsi B', 'Opsi C', 'Opsi D', 'Opsi E', 'Kunci', 'Bobot', 'Hitungan', 'Pedoman esai'] as const;
export type KolomImpor = (typeof KOLOM_IMPOR)[number];
/** Isi satu baris Excel per nama kolom, sebagai teks. */
export type SelBaris = Partial<Record<KolomImpor, string>>;

export const MAKS_BARIS_IMPOR = 300;
const HURUF = ['A', 'B', 'C', 'D', 'E'];

export type SoalImpor = { tipe: TipeSoal; teks: string; bobot: number; hitungan: boolean; pedoman: string | null; opsi: { teks: string; benar: boolean }[] };
/** Satu baris Excel: `soal` terisi bila lolos pemeriksaan; `ringkas` untuk tabel pratinjau. */
export type BarisImpor = { baris: number; soal: SoalImpor | null; masalah: string[]; ringkas: { tipe: string; teks: string; kunci: string; bobot: string } };

const ALIAS_TIPE: Record<string, TipeSoal> = {
  PG: 'PG',
  'PILIHAN GANDA': 'PG',
  PGK: 'PGK',
  'PG KOMPLEKS': 'PGK',
  'PILIHAN GANDA KOMPLEKS': 'PGK',
  BS: 'BS',
  'B/S': 'BS',
  'BENAR/SALAH': 'BS',
  'BENAR SALAH': 'BS',
  ESAI: 'ESAI',
  ESSAY: 'ESAI',
  URAIAN: 'ESAI',
};
const YA = ['YA', 'Y', '1', 'TRUE', 'BENAR'];
const TIDAK = ['', 'TIDAK', 'T', '0', 'FALSE', 'SALAH'];
const KUNCI_BS: Record<string, string> = { BENAR: 'Benar', B: 'Benar', SALAH: 'Salah', S: 'Salah' };

/** Contoh satu baris per tipe: dipakai lembar "Contoh" di templat, dan diuji agar selalu lolos pemeriksaan. */
export const CONTOH_IMPOR: SelBaris[] = [
  {
    No: '1',
    Tipe: 'PG',
    Soal: 'Organel sel yang berfungsi sebagai tempat respirasi sel adalah ...',
    'Opsi A': 'Ribosom',
    'Opsi B': 'Mitokondria',
    'Opsi C': 'Lisosom',
    'Opsi D': 'Badan Golgi',
    Kunci: 'B',
    Bobot: '1',
    Hitungan: 'Tidak',
  },
  { No: '2', Tipe: 'PGK', Soal: 'Manakah yang termasuk bilangan prima? (pilih semua yang benar)', 'Opsi A': '2', 'Opsi B': '4', 'Opsi C': '7', 'Opsi D': '9', Kunci: 'A,C', Bobot: '2' },
  { No: '3', Tipe: 'BS', Soal: 'Air murni mendidih pada suhu 100 °C pada tekanan 1 atm.', Kunci: 'Benar', Bobot: '1' },
  {
    No: '4',
    Tipe: 'ESAI',
    Soal: 'Sebuah mobil menempuh 120 km dalam 2 jam. Hitung kecepatan rata-ratanya!',
    Bobot: '3',
    Hitungan: 'Ya',
    'Pedoman esai': 'Rumus v = s/t (1 poin), substitusi (1 poin), hasil 60 km/jam (1 poin).',
  },
];

/** Isi sel Excel sebagai teks: rich text, hasil rumus, hyperlink, angka, dan tanggal ikut terbaca. */
export function teksSel(v: ExcelJS.CellValue): string {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if ('richText' in v) return v.richText.map((r) => r.text).join('');
  if ('formula' in v || 'sharedFormula' in v) return v.result != null ? teksSel(v.result as ExcelJS.CellValue) : '';
  if ('text' in v) return String(v.text);
  return '';
}

/** Periksa satu baris. Aturan kelengkapan sama dengan finalisasi paket (masalahIsiSoal), ditambah aturan khas Excel. */
export function bacaBarisSoal(sel: SelBaris, baris: number): BarisImpor {
  const ambil = (k: KolomImpor) => (sel[k] ?? '').trim();
  const ringkas = { tipe: ambil('Tipe'), teks: ambil('Soal').replace(/\s+/g, ' ').slice(0, 120), kunci: ambil('Kunci'), bobot: ambil('Bobot') };
  const tipe = ALIAS_TIPE[ambil('Tipe').toUpperCase().replace(/\s+/g, ' ')];
  if (!tipe) return { baris, soal: null, masalah: ['tipe harus PG, PGK, BS, atau ESAI.'], ringkas };
  ringkas.tipe = tipe;
  const masalah: string[] = [];

  const teksBobot = ambil('Bobot');
  const bobot = teksBobot === '' ? 1 : Number(teksBobot);
  const bobotSah = Number.isInteger(bobot) && bobot >= 1 && bobot <= 100;
  if (!bobotSah) masalah.push('bobot harus bilangan bulat 1–100.');

  const hitungan = ambil('Hitungan').toUpperCase();
  if (!YA.includes(hitungan) && !TIDAK.includes(hitungan)) masalah.push('kolom Hitungan diisi Ya atau Tidak.');

  let opsi: SoalImpor['opsi'] = [];
  const kunci = ambil('Kunci').toUpperCase();
  if (tipe === 'PG' || tipe === 'PGK') {
    const isi = HURUF.map((h) => ambil(`Opsi ${h}` as KolomImpor));
    // Sampai opsi terakhir yang terisi; kolom kosong di tengah dilaporkan masalahIsiSoal sebagai opsi kosong.
    const jumlah = isi.reduce((n, t, i) => (t ? i + 1 : n), 0);
    const terisi = HURUF.slice(0, jumlah);
    // "A,C", "A, C", "A;C", dan "AC" sama-sama berarti opsi A dan C.
    const dipilih = new Set(kunci.split(/[\s,;/]+/).filter(Boolean).flatMap((k) => (/^[A-E]+$/.test(k) ? k.split('') : [k])));
    const asing = [...dipilih].filter((k) => !terisi.includes(k));
    if (asing.length) masalah.push(`kunci ${asing.join(', ')} tidak menunjuk opsi yang terisi.`);
    opsi = isi.slice(0, jumlah).map((teks, i) => ({ teks, benar: dipilih.has(HURUF[i]) }));
  } else if (tipe === 'BS') {
    const k = KUNCI_BS[kunci];
    opsi = [
      { teks: 'Benar', benar: k === 'Benar' },
      { teks: 'Salah', benar: k === 'Salah' },
    ];
  }

  const soal: SoalImpor = {
    tipe,
    teks: (sel.Soal ?? '').replace(/\r\n?/g, '\n').trim(),
    bobot: bobotSah ? bobot : 1,
    hitungan: YA.includes(hitungan),
    pedoman: tipe === 'ESAI' ? ambil('Pedoman esai') || null : null,
    opsi,
  };
  masalah.push(...masalahIsiSoal(soal));
  return { baris, soal: masalah.length ? null : soal, masalah, ringkas };
}

/** Baca berkas .xlsx: lembar "Soal" (atau lembar pertama), baris 1 = nama kolom. Baris kosong dilewati. */
export async function bacaFileSoal(berkas: ArrayBuffer): Promise<{ baris: BarisImpor[] } | { galat: string }> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(berkas);
  } catch {
    return { galat: 'Berkas tidak bisa dibaca sebagai Excel (.xlsx). Simpan ulang dari Excel dengan format .xlsx, lalu unggah lagi.' };
  }
  const ws = wb.getWorksheet('Soal') ?? wb.worksheets[0];
  if (!ws) return { galat: 'Berkas tidak berisi lembar kerja.' };
  const kolom = new Map<KolomImpor, number>();
  ws.getRow(1).eachCell((cell, i) => {
    const nama = teksSel(cell.value).trim().toLowerCase();
    const k = KOLOM_IMPOR.find((x) => x.toLowerCase() === nama);
    if (k && !kolom.has(k)) kolom.set(k, i);
  });
  const kurang = (['Tipe', 'Soal'] as const).filter((k) => !kolom.has(k));
  if (kurang.length) return { galat: `Kolom ${kurang.join(' dan ')} tidak ditemukan di baris pertama lembar "${ws.name}". Pakai templat dari aplikasi.` };

  const hasil: BarisImpor[] = [];
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const sel: SelBaris = {};
    for (const [k, i] of kolom) sel[k] = teksSel(row.getCell(i).value);
    if (KOLOM_IMPOR.every((k) => k === 'No' || !(sel[k] ?? '').trim())) continue;
    if (hasil.length >= MAKS_BARIS_IMPOR) return { galat: `Satu kali impor paling banyak ${MAKS_BARIS_IMPOR} soal. Bagi berkas menjadi beberapa bagian.` };
    hasil.push(bacaBarisSoal(sel, r));
  }
  if (!hasil.length) return { galat: `Belum ada soal yang diisi di lembar "${ws.name}".` };
  return { baris: hasil };
}

const LEBAR: Record<KolomImpor, number> = {
  No: 5,
  Tipe: 8,
  Soal: 60,
  'Opsi A': 22,
  'Opsi B': 22,
  'Opsi C': 22,
  'Opsi D': 22,
  'Opsi E': 22,
  Kunci: 9,
  Bobot: 7,
  Hitungan: 10,
  'Pedoman esai': 40,
};

function gayaKepala(row: ExcelJS.Row) {
  row.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    c.alignment = { vertical: 'middle' };
  });
}

/** Lembar dengan kolom templat. Semua sel berformat teks agar "3,14" atau "007" tidak diubah Excel menjadi angka. */
function lembarSoal(wb: ExcelJS.Workbook, nama: string) {
  const ws = wb.addWorksheet(nama, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = KOLOM_IMPOR.map((k) => ({ header: k, key: k, width: LEBAR[k], style: { numFmt: '@', alignment: { wrapText: true, vertical: 'top' } } }));
  gayaKepala(ws.getRow(1));
  return ws;
}

/** Templat impor: lembar "Soal" (diisi guru), "Petunjuk", dan "Contoh". */
export async function buatTemplatSoal(): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Sistem Ujian Online SMAS Bina Taruna';

  const ws = lembarSoal(wb, 'Soal');
  const kolomTipe = KOLOM_IMPOR.indexOf('Tipe') + 1;
  const kolomHitungan = KOLOM_IMPOR.indexOf('Hitungan') + 1;
  for (let r = 2; r <= MAKS_BARIS_IMPOR + 1; r++) {
    ws.getCell(r, kolomTipe).dataValidation = { type: 'list', allowBlank: true, formulae: ['"PG,PGK,BS,ESAI"'] };
    ws.getCell(r, kolomHitungan).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Ya,Tidak"'] };
  }

  const p = wb.addWorksheet('Petunjuk');
  p.columns = [{ width: 16 }, { width: 110 }];
  p.addRow(['Petunjuk impor soal']).font = { bold: true, size: 14 };
  p.addRow([]);
  const petunjuk: [string, string][] = [
    ['Cara pakai', 'Isi soal di lembar "Soal", satu baris per soal mulai baris 2. Jangan ubah nama kolom di baris 1. Simpan sebagai .xlsx, lalu unggah lewat tombol "Impor Excel" di paket soal.'],
    ['Tipe', 'PG (pilihan ganda, 1 kunci), PGK (pilihan ganda kompleks, minimal 2 kunci), BS (Benar/Salah), atau ESAI.'],
    ['Soal', 'Teks soal. Baris baru di dalam sel boleh (Alt+Enter).'],
    [
      'Rumus & format',
      'Berlaku untuk kolom Soal, Opsi, dan Pedoman. Rumus ditulis di antara tanda $ … $ dengan penulisan LaTeX, mis. $\\frac{1}{2}$ atau $x^2 + 1$; rumus kimia $\\ce{H2O}$. **tebal** dan _miring_. Tanda dolar biasa ditulis \\$. Rumus yang salah tulis ditolak di pratinjau. Tabel lebih mudah dibuat lewat tombol Tabel di editor soal setelah impor.',
    ],
    ['Opsi A–E', 'PG 2–5 opsi, PGK 3–5 opsi, diisi berurutan mulai Opsi A tanpa kolom kosong di tengah. Kosongkan untuk BS dan ESAI.'],
    ['Kunci', 'PG: satu huruf (mis. B). PGK: beberapa huruf dipisah koma (mis. A,C). BS: Benar atau Salah. ESAI: kosongkan.'],
    ['Bobot', 'Bilangan bulat 1–100. Kosong berarti 1.'],
    ['Hitungan', 'Ya bila langkah pengerjaan ditulis siswa di kertas. Kosong berarti Tidak.'],
    ['Pedoman esai', 'Pedoman penskoran untuk guru, hanya untuk ESAI. Tidak ditampilkan ke siswa.'],
    ['Gambar', 'Belum bisa lewat Excel. Tambahkan setelah impor lewat tombol ubah pada soal.'],
    ['Pemeriksaan', 'Sistem menampilkan pratinjau dulu. Baris bermasalah ditandai beserta alasannya dan tidak ikut disimpan. Soal yang lolos ditambahkan di akhir paket.'],
  ];
  for (const [k, v] of petunjuk) {
    const row = p.addRow([k, v]);
    row.getCell(1).font = { bold: true };
    row.getCell(2).alignment = { wrapText: true, vertical: 'top' };
  }

  const c = lembarSoal(wb, 'Contoh');
  for (const contoh of CONTOH_IMPOR) c.addRow(KOLOM_IMPOR.map((k) => contoh[k] ?? ''));

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}
