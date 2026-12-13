import { describe, expect, it } from 'vitest';
import { catatKetukan, KETUK_ADMIN } from '../src/lib/ketukRahasia';

/** Mengetuk berurutan pada waktu-waktu (ms) yang diberikan, mulai dari riwayat kosong. */
function ketukBerurutan(waktu: number[]) {
  let riwayat: number[] = [];
  let terbuka = false;
  for (const t of waktu) {
    const h = catatKetukan(riwayat, t);
    riwayat = h.riwayat;
    terbuka = h.terbuka;
  }
  return { riwayat, terbuka };
}

// Saran #1: login admin tersembunyi, logo di halaman utama diketuk 5 kali dalam 3 detik.
describe('catatKetukan', () => {
  it('aturan bawaan: 5 ketukan dalam 3 detik', () => {
    expect(KETUK_ADMIN).toEqual({ jumlah: 5, jendelaMs: 3000 });
  });

  it('5 ketukan dalam 3 detik membuka form admin', () => {
    expect(ketukBerurutan([0, 400, 800, 1200, 1600]).terbuka).toBe(true);
    expect(ketukBerurutan([1000, 1500, 2000, 2500, 3999]).terbuka).toBe(true);
  });

  it('4 ketukan belum membuka', () => {
    expect(ketukBerurutan([0, 300, 600, 900]).terbuka).toBe(false);
  });

  it('5 ketukan yang tersebar lebih dari 3 detik tidak membuka', () => {
    expect(ketukBerurutan([0, 1000, 2000, 3000, 4000]).terbuka).toBe(false);
  });

  it('ketukan yang lebih lama dari 3 detik dibuang dari riwayat', () => {
    expect(ketukBerurutan([0, 1000, 2000, 3500]).riwayat).toEqual([1000, 2000, 3500]);
  });

  it('ketukan lama tidak ikut terhitung: jeda panjang lalu 5 ketukan cepat tetap membuka', () => {
    expect(ketukBerurutan([0, 100, 200, 10_000, 10_200, 10_400, 10_600, 10_800]).terbuka).toBe(true);
  });

  it('riwayat dikosongkan setelah terbuka, jadi ketukan berikutnya mulai dari nol', () => {
    const h = ketukBerurutan([0, 100, 200, 300, 400]);
    expect(h).toEqual({ riwayat: [], terbuka: true });
    expect(catatKetukan(h.riwayat, 500)).toEqual({ riwayat: [500], terbuka: false });
  });

  it('aturan bisa diganti lewat argumen ketiga', () => {
    expect(catatKetukan([0, 100], 200, { jumlah: 3, jendelaMs: 1000 }).terbuka).toBe(true);
    expect(catatKetukan([0, 100], 1200, { jumlah: 3, jendelaMs: 1000 }).terbuka).toBe(false);
  });
});
