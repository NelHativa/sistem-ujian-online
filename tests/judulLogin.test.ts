import { describe, expect, it } from 'vitest';
import { JUDUL_LOGIN_BAWAAN, PANJANG_JUDUL_LOGIN, rapikanJudulLogin } from '../src/lib/judulLogin';

// Judul besar di panel kiri halaman login, diatur Admin Utama di menu Pengaturan.
describe('rapikanJudulLogin', () => {
  it('merapikan spasi dan baris baru', () => {
    expect(rapikanJudulLogin('  Ujian Akhir\n Semester   Ganjil ')).toBe('Ujian Akhir Semester Ganjil');
  });

  it('menolak isian kosong dan yang bukan teks', () => {
    for (const isi of ['', '   ', '\n', undefined, null, 12, true, ['Ujian'], { judul: 'Ujian' }]) expect(rapikanJudulLogin(isi)).toBeNull();
  });

  it('membatasi panjang setelah spasinya dirapikan', () => {
    const pas = 'x'.repeat(PANJANG_JUDUL_LOGIN);
    expect(rapikanJudulLogin(`  ${pas}  `)).toBe(pas);
    expect(rapikanJudulLogin(`${pas}x`)).toBeNull();
  });

  it('judul bawaan lolos aturannya sendiri', () => {
    expect(rapikanJudulLogin(JUDUL_LOGIN_BAWAAN)).toBe(JUDUL_LOGIN_BAWAAN);
  });
});
