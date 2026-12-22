import { describe, expect, it } from 'vitest';
import { inisial } from '../src/lib/format';

describe('inisial nama untuk lingkaran kecil di sebelah nama guru', () => {
  it('memakai huruf pertama nama depan dan nama belakang', () => {
    expect(inisial('Rina Simanjuntak')).toBe('RS');
    expect(inisial('Bagas Saputra Nainggolan')).toBe('BN');
    expect(inisial('Suharto')).toBe('S');
  });

  it('melewati gelar di depan dan di belakang nama', () => {
    expect(inisial('Rina Simanjuntak, S.Pd.')).toBe('RS');
    expect(inisial('Drs. Hotman Siregar, M.Pd.')).toBe('HS');
    expect(inisial('Dra. Hj. Siti Aminah, M.M.')).toBe('SA');
  });

  it('nama yang disingkat tetap menghasilkan huruf', () => {
    expect(inisial('M. Yusuf Lubis, S.Kom.')).toBe('YL');
    expect(inisial('H. M.')).toBe('H');
  });

  it('huruf kecil dan spasi berlebih tidak berpengaruh, nama kosong menghasilkan teks kosong', () => {
    expect(inisial('  maria   hutapea ')).toBe('MH');
    expect(inisial('')).toBe('');
    expect(inisial(' , ')).toBe('');
  });
});
