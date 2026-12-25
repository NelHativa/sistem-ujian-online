import { describe, expect, it } from 'vitest';
import { sisaTinggi } from '@/lib/sisaTinggi';

// Saran #9: tinggi kartu Ringkasan paket mengikuti sisa layar, supaya tombol di bagian bawahnya selalu terjangkau.
describe('sisaTinggi', () => {
  it('di puncak halaman: dari posisi kartu sampai 24 px di atas tepi bawah layar', () => {
    expect(sisaTinggi(718, 228)).toBe(466);
  });

  it('bertambah selama halaman digulir, sampai kartu menempel 16 px dari atas', () => {
    expect(sisaTinggi(718, 100)).toBe(594);
    expect(sisaTinggi(718, 16)).toBe(678);
  });

  it('tidak bertambah lagi bila kartu terdorong ke atas layar', () => {
    expect(sisaTinggi(718, -300)).toBe(678);
  });

  it('jendela yang sangat pendek tetap menyisakan 240 px', () => {
    expect(sisaTinggi(400, 228)).toBe(240);
  });
});
