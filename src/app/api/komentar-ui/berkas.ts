import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Bagian server alat komentar UI sementara. Penjelasan dan cara menghapusnya ada di KomentarUi.tsx. */

export type Komentar = { halaman: string; elemen: string; teks: string; layar: string; komentar: string };

const BERKAS_KOMENTAR = path.join(process.cwd(), 'docs', 'komentar-ui.md');

const KEPALA = [
  '# Komentar UI',
  '',
  'Dicatat oleh alat komentar UI (`KOMENTAR_UI=1`, hanya di mode pengembangan). Kolom Status boleh diubah langsung di file ini, mis. `Baru` menjadi `Selesai`.',
  '',
  '| No | Halaman | Elemen | Teks | Layar | Komentar | Status |',
  '|---|---|---|---|---|---|---|',
];

/** Baris pemisah kepala tabel, atau baris komentar yang diawali nomor. */
const POLA_BARIS = /^\|\s*(?:-+|(\d+))\s*\|/;

export function komentarUiAktif() {
  return process.env.NODE_ENV === 'development' && process.env.KOMENTAR_UI === '1';
}

/** Isi permintaan yang sudah dirapikan, atau null bila bentuknya salah atau komentarnya kosong. */
export function bacaKomentar(b: unknown): Komentar | null {
  const o = (b ?? {}) as Record<string, unknown>;
  const ambil = (kunci: keyof Komentar, maks: number) => (typeof o[kunci] === 'string' ? o[kunci].trim().slice(0, maks) : null);
  const halaman = ambil('halaman', 300);
  const elemen = ambil('elemen', 300);
  const teks = ambil('teks', 200);
  const layar = ambil('layar', 40);
  const komentar = ambil('komentar', 2000);
  if (!halaman || !elemen || teks === null || !layar || !komentar) return null;
  return { halaman, elemen, teks, layar, komentar };
}

/** Teks bebas di dalam sel tabel Markdown: karakter khusus dilindungi, baris baru menjadi <br>. */
const sel = (s: string) => s.replace(/[\\|]/g, '\\$&').replace(/</g, '&lt;').replace(/\r?\n/g, '<br>') || '-';

/** Potongan kode di dalam sel. Di dalam backtick tidak ada cara melindungi karakter, jadi yang merusak tabel dibuang. */
const kode = (s: string) => `\`${s.replace(/[`|\\\s]+/g, ' ')}\``;

/** Menyisipkan komentar di bawah baris tabel terakhir. Isi lain di file, termasuk yang diubah tangan, tidak disentuh. */
export function tambahBaris(isi: string, k: Komentar): { isi: string; nomor: number } {
  const akhirBaris = isi.includes('\r\n') ? '\r\n' : '\n';
  const baris = isi ? isi.split(/\r?\n/) : [];
  if (!baris.some((b) => POLA_BARIS.test(b))) baris.push(...KEPALA, '');
  const nomor = Math.max(0, ...baris.map((b) => Number(POLA_BARIS.exec(b)?.[1] ?? 0))) + 1;
  const letak = baris.findLastIndex((b) => POLA_BARIS.test(b)) + 1;
  baris.splice(letak, 0, `| ${[nomor, kode(k.halaman), kode(k.elemen), sel(k.teks), sel(k.layar), sel(k.komentar), 'Baru'].join(' | ')} |`);
  return { isi: baris.join(akhirBaris), nomor };
}

async function tulis(k: Komentar, berkas: string) {
  const lama = await readFile(berkas, 'utf8').catch((e: NodeJS.ErrnoException) => {
    if (e.code === 'ENOENT') return '';
    throw e;
  });
  const { isi, nomor } = tambahBaris(lama, k);
  await writeFile(berkas, isi);
  return nomor;
}

let antrean: Promise<unknown> = Promise.resolve();

/** Menyimpan satu komentar dan mengembalikan nomornya. Penulisan berurutan, supaya komentar dari dua perangkat tidak saling menimpa. */
export function simpanKomentar(k: Komentar, berkas = BERKAS_KOMENTAR): Promise<number> {
  const hasil = antrean.then(() => tulis(k, berkas));
  antrean = hasil.catch(() => undefined);
  return hasil;
}
