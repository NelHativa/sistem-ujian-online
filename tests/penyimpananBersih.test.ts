import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';

// P3-08/P3-16: pembersihan file hanya di folder dasar, hanya untuk nama sesuai pola, dan tidak pernah mengikuti tautan simbolik keluar folder.
// UPLOAD_DIR diisi folder sementara sebelum modul dimuat; fungsi pembersihan juga diberi folder sementaranya sendiri.
const folderModul = await vi.hoisted(async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const p = await import('node:path');
  const folder = fs.mkdtempSync(p.join(os.tmpdir(), 'ujian-simpan-'));
  process.env.UPLOAD_DIR = folder;
  return folder;
});

import {
  FOLDER_DASAR,
  bacaGambarSoal,
  daftarFileLampiran,
  daftarFolderLampiran,
  daftarGambarUnggahan,
  gambarSoalAda,
  hapusFolderLampiranKosong,
  hapusGambarUnggahan,
  hapusLampiran,
  simpanGambarSoal,
} from '@/lib/penyimpanan';
import { namaGambarUnggahan } from '@/lib/retensi';

const sementara: string[] = [folderModul];
function folderBaru() {
  const f = mkdtempSync(path.join(os.tmpdir(), 'ujian-bersih-'));
  sementara.push(f);
  return f;
}
afterAll(() => {
  for (const f of sementara) rmSync(f, { recursive: true, force: true });
});

const GAMBAR = 'g7-1796908996452-0a1b2c3d.png';
const LAMPIRAN = `${'ab'.repeat(16)}.jpg`;

describe('gambar soal lewat penyimpanan.ts (P3-16)', () => {
  it('folder dasar adalah folder sementara test, bukan data/uploads', () => {
    expect(FOLDER_DASAR).toBe(folderModul);
    expect(FOLDER_DASAR.startsWith(path.resolve(process.cwd(), 'data'))).toBe(false);
  });

  it('simpan, baca, dan cek keberadaan memakai nama berpola unggahan', async () => {
    const nama = await simpanGambarSoal('g7-', new Uint8Array([1, 2, 3]), 'jpg');
    expect(namaGambarUnggahan(nama)).toBe(true);
    expect(readFileSync(path.join(folderModul, nama))).toEqual(Buffer.from([1, 2, 3]));
    expect(await bacaGambarSoal(nama)).toEqual(Buffer.from([1, 2, 3]));
    expect(gambarSoalAda(nama)).toBe(true);
    expect(gambarSoalAda('tidak-ada.png')).toBe(false);
  });

  it('nama tidak aman tidak dibaca', async () => {
    writeFileSync(path.join(path.dirname(folderModul), `rahasia-${path.basename(folderModul)}.png`), 'x');
    sementara.push(path.join(path.dirname(folderModul), `rahasia-${path.basename(folderModul)}.png`));
    expect(await bacaGambarSoal(`../rahasia-${path.basename(folderModul)}.png`)).toBeNull();
    expect(gambarSoalAda(`../rahasia-${path.basename(folderModul)}.png`)).toBe(false);
  });
});

describe('daftar dan hapus gambar unggahan', () => {
  it('hanya file biasa berpola di folder dasar, tanpa subfolder, aset contoh, atau tautan', async () => {
    const dasar = folderBaru();
    const luar = folderBaru();
    writeFileSync(path.join(dasar, GAMBAR), 'abc');
    writeFileSync(path.join(dasar, 'sel-hewan.svg'), '<svg/>');
    writeFileSync(path.join(dasar, '.gitkeep'), '');
    mkdirSync(path.join(dasar, 'sub'));
    writeFileSync(path.join(dasar, 'sub', 'g7-1796908996452-11111111.png'), 'x');
    writeFileSync(path.join(luar, 'g7-1796908996452-22222222.png'), 'luar');
    symlinkSync(path.join(luar, 'g7-1796908996452-22222222.png'), path.join(dasar, 'g7-1796908996452-22222222.png'));
    const lama = new Date('2026-11-01T00:00:00Z');
    utimesSync(path.join(dasar, GAMBAR), lama, lama);

    const daftar = await daftarGambarUnggahan(dasar);
    expect(daftar).toEqual([{ nama: GAMBAR, ukuran: 3, diubah: lama }]);
  });

  it('menghapus file berpola; menolak nama lain, path traversal, dan tautan; file yang sudah hilang dianggap selesai', async () => {
    const dasar = folderBaru();
    const luar = folderBaru();
    writeFileSync(path.join(dasar, GAMBAR), 'abcd');
    writeFileSync(path.join(dasar, 'sel-hewan.svg'), '<svg/>');
    writeFileSync(path.join(luar, 'g7-1796908996452-33333333.png'), 'luar');
    symlinkSync(path.join(luar, 'g7-1796908996452-33333333.png'), path.join(dasar, 'g7-1796908996452-33333333.png'));

    expect(await hapusGambarUnggahan(GAMBAR, dasar)).toBe(4);
    expect(existsSync(path.join(dasar, GAMBAR))).toBe(false);
    expect(await hapusGambarUnggahan(GAMBAR, dasar)).toBe(0);
    await expect(hapusGambarUnggahan('sel-hewan.svg', dasar)).rejects.toThrow(/pola/);
    await expect(hapusGambarUnggahan('../g7-1796908996452-33333333.png', dasar)).rejects.toThrow(/pola/);
    await expect(hapusGambarUnggahan('g7-1796908996452-33333333.png', dasar)).rejects.toThrow(/file biasa/);
    expect(readFileSync(path.join(luar, 'g7-1796908996452-33333333.png'), 'utf8')).toBe('luar');
    expect(existsSync(path.join(dasar, 'sel-hewan.svg'))).toBe(true);
  });

  it('folder dasar yang tidak ada: daftar kosong, hapus tidak melakukan apa pun', async () => {
    const hilang = path.join(folderBaru(), 'tidak-ada');
    expect(await daftarGambarUnggahan(hilang)).toEqual([]);
    expect(await hapusGambarUnggahan(GAMBAR, hilang)).toBe(0);
  });
});

describe('daftar dan hapus lampiran hitungan', () => {
  it('hanya folder sesi sungguhan dan file bernama acak', async () => {
    const dasar = folderBaru();
    const luar = folderBaru();
    mkdirSync(path.join(dasar, 'lampiran', '12'), { recursive: true });
    mkdirSync(path.join(dasar, 'lampiran', 'abc'));
    mkdirSync(path.join(dasar, 'lampiran', '0'));
    writeFileSync(path.join(dasar, 'lampiran', '12', LAMPIRAN), '12345');
    writeFileSync(path.join(dasar, 'lampiran', '12', 'catatan.txt'), 'x');
    mkdirSync(path.join(luar, '99'));
    writeFileSync(path.join(luar, '99', LAMPIRAN), 'luar');
    symlinkSync(path.join(luar, '99'), path.join(dasar, 'lampiran', '99'));

    expect(await daftarFolderLampiran(dasar)).toEqual([12]);
    expect((await daftarFileLampiran(12, dasar)).map((f) => [f.nama, f.ukuran])).toEqual([[LAMPIRAN, 5]]);
    // Folder sesi berupa tautan tidak dibuka, walau dipanggil langsung dengan id-nya.
    expect(await daftarFileLampiran(99, dasar)).toEqual([]);
    // Folder tautan tidak dibuka, dan penghapusannya ditolak sehingga file di luar tetap utuh.
    await expect(hapusLampiran(99, LAMPIRAN, dasar)).rejects.toThrow(/tautan/);
    expect(readFileSync(path.join(luar, '99', LAMPIRAN), 'utf8')).toBe('luar');

    expect(await hapusLampiran(12, LAMPIRAN, dasar)).toBe(5);
    await expect(hapusLampiran(12, 'catatan.txt', dasar)).rejects.toThrow();
    await hapusFolderLampiranKosong(12, dasar);
    expect(existsSync(path.join(dasar, 'lampiran', '12'))).toBe(true);
    rmSync(path.join(dasar, 'lampiran', '12', 'catatan.txt'));
    await hapusFolderLampiranKosong(12, dasar);
    expect(existsSync(path.join(dasar, 'lampiran', '12'))).toBe(false);
  });

  it('folder lampiran berupa tautan tidak dibaca sama sekali', async () => {
    const dasar = folderBaru();
    const luar = folderBaru();
    mkdirSync(path.join(luar, '5'));
    writeFileSync(path.join(luar, '5', LAMPIRAN), 'luar');
    symlinkSync(luar, path.join(dasar, 'lampiran'));
    expect(await daftarFolderLampiran(dasar)).toEqual([]);
    expect(await daftarFileLampiran(5, dasar)).toEqual([]);
    await expect(hapusLampiran(5, LAMPIRAN, dasar)).rejects.toThrow(/tautan/);
    expect(readFileSync(path.join(luar, '5', LAMPIRAN), 'utf8')).toBe('luar');
  });

  it('folder kosong hanya dihapus bila jalurnya yang sudah di-resolve berada di dalam folder dasar', async () => {
    // `lampiran` berupa tautan ke luar: folder kosong `<luar>/77` tidak boleh ikut terhapus.
    const dasar = folderBaru();
    const luar = folderBaru();
    mkdirSync(path.join(luar, '77'));
    symlinkSync(luar, path.join(dasar, 'lampiran'));
    await hapusFolderLampiranKosong(77, dasar);
    expect(existsSync(path.join(luar, '77'))).toBe(true);

    // Folder sesi berupa tautan ke folder kosong di luar: tautan dan targetnya dibiarkan.
    const dasar2 = folderBaru();
    mkdirSync(path.join(dasar2, 'lampiran'));
    mkdirSync(path.join(luar, '78'));
    symlinkSync(path.join(luar, '78'), path.join(dasar2, 'lampiran', '78'));
    await hapusFolderLampiranKosong(78, dasar2);
    expect(existsSync(path.join(luar, '78'))).toBe(true);

    // Folder dasar sendiri boleh berupa tautan (UPLOAD_DIR); folder kosong di dalamnya tetap dihapus.
    const asli = folderBaru();
    mkdirSync(path.join(asli, 'lampiran', '79'), { recursive: true });
    const tautanDasar = path.join(folderBaru(), 'dasar');
    symlinkSync(asli, tautanDasar);
    await hapusFolderLampiranKosong(79, tautanDasar);
    expect(existsSync(path.join(asli, 'lampiran', '79'))).toBe(false);
  });
});
