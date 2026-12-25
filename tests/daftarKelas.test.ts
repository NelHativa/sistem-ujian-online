import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DaftarKelas } from '@/components/DaftarKelas';

// Kolom Kelas di Mengawas (guru) dan Jadwal sesi (admin): satu kelas per baris dengan titik warna menurut jurusan.
const kelas = (nama: string) => ({ id: [...nama].reduce((a, h) => a * 31 + h.charCodeAt(0), 7), nama, jurusan: nama.split(' ')[1] });
const render = (nama: string[], ruang: string | null = null) => renderToStaticMarkup(createElement(DaftarKelas, { kelas: nama.map(kelas), ruang }));
const baris = (html: string) => [...html.matchAll(/<li[^>]*>(.*?)<\/li>/gs)].map((m) => ({ teks: m[1].replace(/<[^>]+>/g, ''), titik: /<span[^>]*class="([^"]*)"/.exec(m[1])?.[1] }));

describe('DaftarKelas', () => {
  it('mengurutkan kelas menurut nama dan nomor, bukan urutan huruf', () => {
    expect(baris(render(['XI IPS 1', 'XI IPA 10', 'XI IPA 2', 'X IPA 1'])).map((b) => b.teks)).toEqual(['X IPA 1', 'XI IPA 2', 'XI IPA 10', 'XI IPS 1']);
  });

  it('memberi warna yang sama untuk jurusan yang sama dan warna berbeda untuk IPA, IPS, dan jurusan lain', () => {
    const [ipa1, ipa2, ips, bahasa] = baris(render(['XI IPA 1', 'XI IPA 2', 'XI IPS 1', 'XII BAHASA 1'])).map((b) => b.titik);
    expect(ipa1).toBe(ipa2);
    expect(new Set([ipa1, ips, bahasa]).size).toBe(3);
  });

  it('menampilkan ruang hanya bila sudah diisi', () => {
    expect(render(['XI IPA 1'], '07')).toContain('Ruang 07');
    expect(render(['XI IPA 1'])).not.toContain('Ruang');
  });
});
