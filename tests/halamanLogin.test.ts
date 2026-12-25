import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// Saran #13: satu halaman login untuk siswa dan guru. Admin tetap lewat ketukan logo, tanpa petunjuk apa pun di halaman.
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: () => {}, refresh: () => {} }) }));

import { HalamanLogin } from '@/components/HalamanLogin';
import { LoginForm } from '@/components/LoginForm';
import nextConfig from '../next.config';

const html = renderToStaticMarkup(createElement(HalamanLogin, { judulLogin: 'Ujian Akhir Semester', tahun: '2026' }));
const label = (h: string) => [...h.matchAll(/<label[^>]*>(.*?)<\/label>/g)].map((m) => m[1]);

describe('halaman login', () => {
  it('hanya berisi ID, Password, dan Captcha', () => {
    expect(label(html)).toEqual(['ID', 'Password', 'Captcha']);
    expect(html).toContain('Ujian Akhir Semester');
    expect(html).toMatch(/<button type="submit"[^>]*>.*?Masuk<\/button>/);
  });

  it('tanpa sebutan peran, contoh isian, dan hint password', () => {
    for (const teks of ['Masuk sebagai', 'Murid', 'NISN', 'NUPTK', 'NRG', 'NPK', 'Nomor induk', 'Tanggal lahir', 'Hint', 'YYYYMMDD', 'Kembali']) {
      expect(html, teks).not.toContain(teks);
    }
    expect([...html.matchAll(/placeholder="([^"]*)"/g)].map((m) => m[1])).toEqual(['Ketik kode di atas']);
  });

  it('tidak memuat petunjuk login admin', () => {
    expect(html.toLowerCase()).not.toContain('admin');
  });
});

describe('keyboard HP di form login', () => {
  const inputMode = (admin: boolean, id: string) =>
    renderToStaticMarkup(createElement(LoginForm, { admin })).match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))![0].match(/inputMode="(\w+)"/)?.[1];

  it('ID siswa dan guru memakai keypad angka, username admin tidak', () => {
    expect(inputMode(false, 'id')).toBe('numeric');
    expect(inputMode(true, 'id')).toBe('text');
  });

  it('password selalu memakai keyboard biasa, karena password yang sudah diganti bisa berisi huruf', () => {
    expect(inputMode(false, 'pw')).toBeUndefined();
    expect(inputMode(true, 'pw')).toBeUndefined();
  });
});

describe('alamat login lama', () => {
  it('/siswa dan /guru dialihkan ke /, tanpa menyentuh halaman di bawahnya', async () => {
    const alih = await nextConfig.redirects!();
    expect(alih).toEqual([
      { source: '/siswa', destination: '/', permanent: false },
      { source: '/guru', destination: '/', permanent: false },
    ]);
  });
});
