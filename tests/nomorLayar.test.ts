import { describe, expect, it, vi } from 'vitest';
import { nomorLayarSiswa } from '../src/lib/acak';
import { soalUntukSiswa } from '../src/lib/ujianSiswa';

// Halaman koreksi (Gusti) menghitung nomor soal di layar siswa dengan nomorLayarSiswa(), sedangkan perangkat siswa
// menerima nomor dari soalUntukSiswa() (Jo #1). Keduanya harus selalu sama, karena guru mencocokkan nomor itu dengan
// nomor yang ditulis siswa di kertas hitungan. soalUntukSiswa() membaca database, jadi di sini diganti data tiruan.
type SoalTiruan = { id: number; nomor: number; tipe: string; teks: string; gambar: unknown; hitungan: boolean; pedoman: null; opsi: [] };

const db = vi.hoisted(() => ({ paket: { acakSoal: false, acakOpsi: true }, soal: [] as SoalTiruan[] }));

vi.mock('../src/lib/db', () => ({
  prisma: {
    paketSoal: { findUniqueOrThrow: async () => db.paket },
    // Meniru orderBy Prisma: hanya diurutkan bila diminta, supaya test gagal bila soalUntukSiswa() berhenti mengurutkan per nomor.
    soal: {
      findMany: async (args: { orderBy?: { nomor?: 'asc' | 'desc' } }) =>
        args.orderBy?.nomor === 'asc' ? [...db.soal].sort((a, b) => a.nomor - b.nomor) : [...db.soal],
    },
  },
}));

// Tipe diselang-seling seperti paket yang disusun per materi. Id sengaja tidak searah dengan nomor.
const TIPE = ['PG', 'PG', 'PGK', 'ESAI', 'PG', 'BS', 'PGK', 'ESAI', 'PG', 'BS', 'PG', 'ESAI'];
const paket = TIPE.map((tipe, i) => ({ id: 300 - i * 11, nomor: i + 1, tipe }));
// Disimpan terbalik, seperti urutan fisik tabel yang tidak dijamin sama dengan nomor.
db.soal = [...paket].reverse().map((s) => ({ ...s, teks: `Soal ${s.nomor}`, gambar: [], hitungan: s.tipe === 'ESAI', pedoman: null, opsi: [] }));

const SEED = [0, 1, 2, 42, 2 ** 31 - 1, ...Array.from({ length: 95 }, (_, i) => (i * 97_531_357 + 12_345) % 2 ** 31)];

async function nomorDiLayarSiswa(seed: number) {
  return new Map((await soalUntukSiswa(1, seed)).map((s) => [s.id, s.nomor]));
}

describe('nomorLayarSiswa sama dengan nomor di layar siswa', () => {
  it('acak soal aktif: sama untuk setiap seed', async () => {
    db.paket.acakSoal = true;
    for (const seed of SEED) expect(nomorLayarSiswa(paket, seed, true)).toEqual(await nomorDiLayarSiswa(seed));
  });

  it('acak soal aktif: nomor memang berubah untuk sebagian besar siswa (test di atas tidak lolos karena kebetulan)', () => {
    const berubah = SEED.filter((seed) => paket.some((s) => nomorLayarSiswa(paket, seed, true).get(s.id) !== s.nomor));
    expect(berubah.length).toBeGreaterThan(SEED.length / 2);
  });

  it('acak soal mati: nomor layar sama dengan nomor paket', async () => {
    db.paket.acakSoal = false;
    for (const seed of SEED.slice(0, 10)) {
      const layar = await nomorDiLayarSiswa(seed);
      expect(nomorLayarSiswa(paket, seed, false)).toEqual(layar);
      for (const s of paket) expect(layar.get(s.id)).toBe(s.nomor);
    }
  });

  it('soal hanya bertukar nomor dengan soal bertipe sama', () => {
    for (const seed of SEED) {
      const nomor = nomorLayarSiswa(paket, seed, true);
      for (const s of paket) expect(TIPE[nomor.get(s.id)! - 1]).toBe(s.tipe);
    }
  });
});
