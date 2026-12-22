import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Cache soal per paket untuk GET langkah KERJAKAN (src/lib/ujianSiswa.ts): satu query per paket per 5 menit,
// pengacakan per siswa tetap per permintaan, isi cache tidak pernah berubah, dan tidak bocor antar paket.
type OpsiTiruan = { id: number; teks: string };
type SoalTiruan = { id: number; nomor: number; tipe: string; teks: string; gambar: unknown; hitungan: boolean; opsi: OpsiTiruan[] };

const db = vi.hoisted(() => ({
  soal: new Map<number, SoalTiruan[]>(),
  gagal: new Set<number>(),
  panggilFindMany: [] as number[],
  panggilPaket: 0,
  panggilHitung: 0,
  foto: new Map<number, boolean>(),
}));

vi.mock('../src/lib/db', () => ({
  prisma: {
    paketSoal: {
      findUniqueOrThrow: async () => {
        db.panggilPaket++;
        return { acakSoal: true, acakOpsi: true };
      },
      findUnique: async (args: { where: { id: number } }) => ({ fotoHitungan: db.foto.get(args.where.id) ?? false }),
    },
    soal: {
      findMany: async (args: { where: { paketId: number } }) => {
        const paketId = args.where.paketId;
        db.panggilFindMany.push(paketId);
        await new Promise((r) => setTimeout(r, 5));
        if (db.gagal.has(paketId)) throw new Error('DB mati');
        return db.soal.get(paketId) ?? [];
      },
      count: async (args: { where: { paketId: number } }) => {
        db.panggilHitung++;
        return (db.soal.get(args.where.paketId) ?? []).length;
      },
      findFirst: async (args: { where: { paketId: number } }) => {
        db.panggilHitung++;
        return (db.soal.get(args.where.paketId) ?? []).some((s) => s.hitungan) ? { id: 1 } : null;
      },
    },
  },
}));

import { nomorLayarSiswa } from '../src/lib/acak';
import { ringkasanSoal, soalRingkasPaket, soalUntukSiswa } from '../src/lib/ujianSiswa';

const TIPE = ['PG', 'PGK', 'PG', 'BS', 'ESAI', 'PG', 'PGK', 'BS'];
const buatPaket = (dasarId: number, hitungan: boolean): SoalTiruan[] =>
  TIPE.map((tipe, i) => ({
    id: dasarId + i,
    nomor: i + 1,
    tipe,
    teks: `Soal ${dasarId}-${i + 1}`,
    gambar: [],
    hitungan: hitungan && tipe === 'ESAI',
    opsi: tipe === 'ESAI' ? [] : [1, 2, 3, 4].map((o) => ({ id: dasarId * 10 + i * 4 + o, teks: `opsi ${o}` })),
  }));

const SAKELAR = { acakSoal: true, acakOpsi: true };
let paketBerikut = 1;

beforeEach(() => {
  db.panggilFindMany.length = 0;
  db.panggilPaket = 0;
  db.panggilHitung = 0;
});

afterEach(() => {
  vi.useRealTimers();
});

/** Id paket baru per test, karena cache hidup di modul selama satu file test. */
function paketBaru(hitungan = true) {
  const id = paketBerikut++;
  db.soal.set(id, buatPaket(id * 1000, hitungan));
  db.foto.set(id, hitungan); // Saran #3: sakelar foto ikut menyala bila paket punya soal hitungan
  return id;
}

describe('cache soal per paket (KERJAKAN)', () => {
  it('banyak siswa (seed berbeda) dan permintaan serentak hanya memicu satu query soal', async () => {
    const paketId = paketBaru();
    const hasil = await Promise.all([1, 2, 3, 42, 99].map((seed) => soalUntukSiswa(paketId, seed, SAKELAR)));
    expect(db.panggilFindMany).toEqual([paketId]);
    // Sakelar dari konteks: tidak ada query paket.
    expect(db.panggilPaket).toBe(0);
    // Pengacakan tetap per siswa: nomor tampil sama dengan perhitungan halaman koreksi untuk setiap seed.
    for (const [i, seed] of [1, 2, 3, 42, 99].entries()) {
      const nomor = new Map(hasil[i].map((s) => [s.id, s.nomor]));
      expect(nomor).toEqual(nomorLayarSiswa(db.soal.get(paketId)!, seed, true));
    }
  });

  it('isi cache tidak berubah oleh pengacakan, dan hasil seed yang sama tetap identik', async () => {
    const paketId = paketBaru();
    const salinanAsli = structuredClone(db.soal.get(paketId));
    const pertama = await soalUntukSiswa(paketId, 7, SAKELAR);
    for (let seed = 0; seed < 50; seed++) await soalUntukSiswa(paketId, seed, SAKELAR);
    const kedua = await soalUntukSiswa(paketId, 7, SAKELAR);
    expect(kedua).toEqual(pertama);
    expect(db.soal.get(paketId)).toEqual(salinanAsli);
    expect(db.panggilFindMany).toEqual([paketId]);
    // Tanpa kunci jawaban: opsi hanya id dan teks.
    for (const s of kedua) for (const o of s.opsi) expect(Object.keys(o).sort()).toEqual(['id', 'teks']);
  });

  it('tidak bocor antar paket', async () => {
    const a = paketBaru();
    const b = paketBaru();
    const soalA = await soalUntukSiswa(a, 5, SAKELAR);
    const soalB = await soalUntukSiswa(b, 5, SAKELAR);
    expect(db.panggilFindMany).toEqual([a, b]);
    expect(new Set(soalA.map((s) => s.id))).toEqual(new Set(db.soal.get(a)!.map((s) => s.id)));
    expect(new Set(soalB.map((s) => s.id))).toEqual(new Set(db.soal.get(b)!.map((s) => s.id)));
  });

  it('dimuat ulang setelah 5 menit', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const paketId = paketBaru();
    await soalUntukSiswa(paketId, 1, SAKELAR);
    vi.setSystemTime(Date.now() + 5 * 60_000 - 1);
    await soalUntukSiswa(paketId, 1, SAKELAR);
    expect(db.panggilFindMany).toEqual([paketId]);
    vi.setSystemTime(Date.now() + 2);
    await soalUntukSiswa(paketId, 1, SAKELAR);
    expect(db.panggilFindMany).toEqual([paketId, paketId]);
  });

  it('query gagal tidak tersimpan di cache', async () => {
    const paketId = paketBaru();
    db.gagal.add(paketId);
    await expect(soalUntukSiswa(paketId, 1, SAKELAR)).rejects.toThrow('DB mati');
    db.gagal.delete(paketId);
    expect(await soalUntukSiswa(paketId, 1, SAKELAR)).toHaveLength(TIPE.length);
    expect(db.panggilFindMany).toEqual([paketId, paketId]);
  });

  it('tanpa sakelar, sakelar dibaca dari paket', async () => {
    const paketId = paketBaru();
    await soalUntukSiswa(paketId, 1);
    expect(db.panggilPaket).toBe(1);
  });
});

describe('ringkasanSoal (KONFIRMASI / ruang tunggu)', () => {
  it('tanpa cache: query hitung biasa, dan tidak mengisi cache', async () => {
    const paketId = paketBaru();
    expect(await ringkasanSoal(paketId)).toEqual({ jumlahSoal: TIPE.length, adaHitungan: true });
    expect(db.panggilHitung).toBe(1);
    expect(db.panggilFindMany).toEqual([]);
    // Ruang tunggu sebelum jam mulai: paket masih bisa diubah, jadi ringkasan berikutnya tetap membaca DB.
    db.soal.set(paketId, buatPaket(paketId * 1000, false).slice(0, 3));
    db.foto.set(paketId, false);
    expect(await ringkasanSoal(paketId)).toEqual({ jumlahSoal: 3, adaHitungan: false });
  });

  it('cache sudah terisi oleh KERJAKAN: ringkasan diambil dari cache tanpa query', async () => {
    const paketId = paketBaru(false);
    await soalUntukSiswa(paketId, 1, SAKELAR);
    db.panggilHitung = 0;
    expect(await ringkasanSoal(paketId)).toEqual({ jumlahSoal: TIPE.length, adaHitungan: false });
    expect(db.panggilHitung).toBe(0);
  });
});

describe('soalRingkasPaket (validasi jawaban, route jawaban; P3-53)', () => {
  it('mengembalikan tipe dan id opsi yang benar per soal', async () => {
    const paketId = paketBaru();
    const ringkas = await soalRingkasPaket(paketId, [paketId * 1000]);
    expect(ringkas.size).toBe(TIPE.length);
    TIPE.forEach((tipe, i) => {
      const s = db.soal.get(paketId)![i];
      expect(ringkas.get(s.id)).toEqual({ id: s.id, tipe, opsiIds: new Set(s.opsi.map((o) => o.id)) });
    });
    // Soal ESAI tidak punya opsi.
    expect(ringkas.get(paketId * 1000 + 4)!.opsiIds.size).toBe(0);
  });

  it('berbagi cache dengan KERJAKAN: tidak ada query tambahan, dan panggilan berulang juga tidak memicu query', async () => {
    const paketId = paketBaru();
    await soalUntukSiswa(paketId, 3, SAKELAR);
    expect(db.panggilFindMany).toEqual([paketId]);
    await soalRingkasPaket(paketId, [paketId * 1000]);
    await soalRingkasPaket(paketId, [paketId * 1000 + 1, paketId * 1000 + 2]);
    expect(db.panggilFindMany).toEqual([paketId]);
  });

  it('soalId yang tidak dikenal memuat ulang daftar sekali, dan soal baru ikut terbaca', async () => {
    const paketId = paketBaru();
    await soalRingkasPaket(paketId, [paketId * 1000]);
    expect(db.panggilFindMany).toEqual([paketId]);

    const soalBaru = { id: paketId * 1000 + 99, nomor: 9, tipe: 'BS', teks: 'baru', gambar: [], hitungan: false, opsi: [] };
    db.soal.set(paketId, [...db.soal.get(paketId)!, soalBaru]);
    const ringkas = await soalRingkasPaket(paketId, [soalBaru.id]);
    expect(db.panggilFindMany).toEqual([paketId, paketId]);
    expect(ringkas.get(soalBaru.id)).toEqual({ id: soalBaru.id, tipe: 'BS', opsiIds: new Set() });
  });

  it('soalId yang tetap tidak dikenal setelah dimuat ulang: hanya satu muat ulang, tanpa galat', async () => {
    const paketId = paketBaru();
    await soalRingkasPaket(paketId, [paketId * 1000]);
    const ringkas = await soalRingkasPaket(paketId, [123_456_789]);
    expect(db.panggilFindMany).toEqual([paketId, paketId]);
    expect(ringkas.has(123_456_789)).toBe(false);
  });

  it('kedaluwarsa setelah 5 menit lalu dimuat ulang', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const paketId = paketBaru();
    await soalRingkasPaket(paketId, [paketId * 1000]);
    vi.setSystemTime(Date.now() + 5 * 60_000 - 1);
    await soalRingkasPaket(paketId, [paketId * 1000]);
    expect(db.panggilFindMany).toEqual([paketId]);
    vi.setSystemTime(Date.now() + 2);
    await soalRingkasPaket(paketId, [paketId * 1000]);
    expect(db.panggilFindMany).toEqual([paketId, paketId]);
  });

  it('query gagal tidak tersimpan di cache', async () => {
    const paketId = paketBaru();
    db.gagal.add(paketId);
    await expect(soalRingkasPaket(paketId, [paketId * 1000])).rejects.toThrow('DB mati');
    db.gagal.delete(paketId);
    expect((await soalRingkasPaket(paketId, [paketId * 1000])).size).toBe(TIPE.length);
    expect(db.panggilFindMany).toEqual([paketId, paketId]);
  });

  it('panggilan serentak pada cache kosong hanya memicu satu query', async () => {
    const paketId = paketBaru();
    const hasil = await Promise.all([1, 2, 3, 4, 5].map(() => soalRingkasPaket(paketId, [paketId * 1000])));
    expect(db.panggilFindMany).toEqual([paketId]);
    expect(hasil[0]).toBe(hasil[4]);
  });
});
