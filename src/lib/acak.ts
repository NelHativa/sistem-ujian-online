// Pengacakan opsi yang deterministik per siswa (SOAL-10): urutan sama setiap kali dimuat ulang.

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function acakDeterministik<T>(items: T[], seed: number, salt: number): T[] {
  const rnd = mulberry32((seed ^ Math.imul(salt + 1, 2654435761)) >>> 0);
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function seedAcak() {
  return Math.floor(Math.random() * 2 ** 31);
}

/**
 * Acak urutan soal per siswa, hanya di dalam kelompok tipe yang sama (Jo #1).
 * Posisi setiap tipe tidak berubah: posisi yang tadinya PG tetap diisi soal PG, dan seterusnya,
 * sehingga tidak ada soal yang pindah kelompok dan susunan kelompok tetap seperti yang disusun guru.
 * Deterministik per seed, jadi urutannya sama setelah reload.
 */
export function acakPerTipe<T extends { tipe: string }>(soal: T[], seed: number): T[] {
  const perTipe = new Map<string, T[]>();
  for (const s of soal) perTipe.set(s.tipe, [...(perTipe.get(s.tipe) ?? []), s]);
  // Salt negatif agar tidak sama dengan salt pengacakan opsi (memakai id soal yang selalu positif).
  const teracak = new Map([...perTipe].map(([tipe, daftar], i) => [tipe, acakDeterministik(daftar, seed, -(i + 1))]));
  return soal.map((s) => teracak.get(s.tipe)!.shift()!);
}

/**
 * Nomor yang dilihat siswa untuk tiap soal: Map id soal → nomor tampil (posisi 1..n di perangkat siswa).
 * Dipakai halaman koreksi (Gusti) agar guru bisa mencocokkan nomor yang ditulis siswa di kertas/foto hitungan.
 * Harus sama persis dengan `nomor` dari soalUntukSiswa() (src/lib/ujianSiswa.ts): `soal` diurutkan menurut nomor paket
 * (urutan salt tiap tipe bergantung padanya), dan diacak dengan acakPerTipe() hanya bila `PaketSoal.acakSoal` aktif.
 * Kesamaan keduanya dijaga tests/nomorLayar.test.ts.
 */
export function nomorLayarSiswa<T extends { id: number; tipe: string }>(soal: T[], seed: number, acakSoal: boolean) {
  const urutan = acakSoal ? acakPerTipe(soal, seed) : soal;
  return new Map(urutan.map((s, i) => [s.id, i + 1]));
}
