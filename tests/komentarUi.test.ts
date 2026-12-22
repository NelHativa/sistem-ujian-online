// Test alat komentar UI sementara. Hapus bersama folder src/app/api/komentar-ui/.
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Komentar, bacaKomentar, simpanKomentar, tambahBaris } from '@/app/api/komentar-ui/berkas';
import { POST } from '@/app/api/komentar-ui/route';

const contoh: Komentar = { halaman: '/guru/beranda', elemen: 'main > h1', teks: 'Beranda', layar: '390 × 844', komentar: 'Judul terlalu besar' };
const baris = (isi: string) => isi.split('\n').filter((b) => /^\| \d/.test(b));

describe('tambahBaris', () => {
  it('membuat tabel baru dengan nomor 1 dan status Baru', () => {
    const h = tambahBaris('', contoh);
    expect(h.nomor).toBe(1);
    expect(h.isi).toContain('| No | Halaman | Elemen | Teks | Layar | Komentar | Status |');
    expect(baris(h.isi)).toEqual(['| 1 | `/guru/beranda` | `main > h1` | Beranda | 390 × 844 | Judul terlalu besar | Baru |']);
  });

  it('melanjutkan dari nomor terbesar, tanpa mengubah status dan catatan yang ditulis tangan', () => {
    const awal = tambahBaris(tambahBaris('', contoh).isi, contoh).isi.replace(/Baru \|\n$/, 'Selesai |\n') + '\nCatatan rapat.\n';
    const h = tambahBaris(awal, { ...contoh, komentar: 'Ketiga' });
    expect(h.nomor).toBe(3);
    expect(baris(h.isi).map((b) => b.split(' | ').at(-1))).toEqual(['Baru |', 'Selesai |', 'Baru |']);
    expect(h.isi.endsWith('| Ketiga | Baru |\n\nCatatan rapat.\n')).toBe(true);
  });

  it('menjaga satu komentar tetap satu baris tabel', () => {
    const h = tambahBaris('', { ...contoh, elemen: 'a`b|c', teks: 'A | B', komentar: 'baris 1\r\nbaris 2 <b> \\| x' });
    expect(baris(h.isi)).toEqual(['| 1 | `/guru/beranda` | `a b c` | A \\| B | 390 × 844 | baris 1<br>baris 2 &lt;b> \\\\\\| x | Baru |']);
  });

  it('mengikuti akhir baris CRLF', () => {
    const crlf = tambahBaris('', contoh).isi.replace(/\n/g, '\r\n');
    expect(tambahBaris(crlf, contoh).isi.replace(/\r\n/g, '')).not.toContain('\n');
  });
});

describe('bacaKomentar', () => {
  it('menolak bentuk yang salah dan komentar kosong', () => {
    for (const b of [null, 'teks', [], { ...contoh, komentar: '  ' }, { ...contoh, halaman: 1 }, { ...contoh, elemen: undefined }]) expect(bacaKomentar(b)).toBeNull();
  });
  it('membolehkan elemen tanpa teks dan memotong isian yang terlalu panjang', () => {
    expect(bacaKomentar({ ...contoh, teks: '' })).toEqual({ ...contoh, teks: '' });
    expect(bacaKomentar({ ...contoh, komentar: 'x'.repeat(9000) })?.komentar).toHaveLength(2000);
  });
});

describe('simpanKomentar', () => {
  let folder: string;
  beforeEach(async () => void (folder = await mkdtemp(path.join(tmpdir(), 'komentar-ui-'))));
  afterEach(() => rm(folder, { recursive: true, force: true }));

  it('memberi nomor unik saat beberapa komentar disimpan bersamaan', async () => {
    const berkas = path.join(folder, 'komentar.md');
    const nomor = await Promise.all(Array.from({ length: 10 }, () => simpanKomentar(contoh, berkas)));
    expect(nomor).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(baris(await readFile(berkas, 'utf8'))).toHaveLength(10);
  });

  it('tetap bisa menyimpan setelah satu penulisan gagal', async () => {
    await expect(simpanKomentar(contoh, path.join(folder, 'tidak-ada', 'k.md'))).rejects.toThrow();
    const berkas = path.join(folder, 'komentar.md');
    await writeFile(berkas, '');
    expect(await simpanKomentar(contoh, berkas)).toBe(1);
  });
});

describe('POST /api/komentar-ui', () => {
  afterEach(() => vi.unstubAllEnvs());
  // Isi sengaja tidak valid: bila penjaga lolos, jawabannya 400, dan docs/komentar-ui.md tidak pernah tersentuh.
  const kirim = () => POST(new Request('http://uji/api/komentar-ui', { method: 'POST', body: '{}' }));

  it.each([
    ['production', '1', 404],
    ['development', '', 404],
    ['development', '0', 404],
    ['development', '1', 400],
  ])('NODE_ENV=%s KOMENTAR_UI=%s menjawab %i', async (mode, sakelar, status) => {
    vi.stubEnv('NODE_ENV', mode);
    vi.stubEnv('KOMENTAR_UI', sakelar);
    expect((await kirim()).status).toBe(status);
  });
});
