// Deteksi bentrok jadwal sesi (Raka #11): murni, tanpa database, aman dipakai klien. Dipakai jadwal massal dan peringatan di form satu sesi.
// Irisan di sini adalah irisan waktu sungguhan; jendela 60 menit di token.ts (P3-32) hanya untuk keunikan token dan bukan aturan bentrok.

export type JadwalSesi = { paketId: number; mulai: Date; selesai: Date; kelasIds: readonly number[]; pengawasIds: readonly number[] };
export type SesiAda = JadwalSesi & { id: number };

/** `dengan`: baris lain di tabel yang sama (indeks dari 0), atau sesi yang sudah tersimpan. */
export type Pasangan = { baris: number } | { sesiId: number };
/** KELAS dan PENGAWAS adalah peringatan; DUPLIKAT (paket, kelas, dan jam sama persis) adalah kesalahan. */
export type Bentrok = { jenis: 'KELAS' | 'PENGAWAS'; id: number; dengan: Pasangan } | { jenis: 'DUPLIKAT'; dengan: Pasangan };

type Rentang = { mulai: Date; selesai: Date };

/** Dua rentang beririsan bila masing-masing mulai sebelum yang lain selesai. Bersebelahan persis (selesai = mulai) bukan irisan. */
export const waktuBeririsan = (a: Rentang, b: Rentang) => a.mulai < b.selesai && b.mulai < a.selesai;

const sama = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((x) => b.includes(x));

const duplikat = (a: JadwalSesi, b: JadwalSesi) =>
  a.paketId === b.paketId && a.mulai.getTime() === b.mulai.getTime() && a.selesai.getTime() === b.selesai.getTime() && sama(a.kelasIds, b.kelasIds);

function bentrokDua(a: JadwalSesi, b: JadwalSesi, dengan: Pasangan): Bentrok[] {
  if (!waktuBeririsan(a, b)) return [];
  const hasil: Bentrok[] = [];
  if (duplikat(a, b)) hasil.push({ jenis: 'DUPLIKAT', dengan });
  for (const id of a.kelasIds.filter((k) => b.kelasIds.includes(k))) hasil.push({ jenis: 'KELAS', id, dengan });
  for (const id of a.pengawasIds.filter((g) => b.pengawasIds.includes(g))) hasil.push({ jenis: 'PENGAWAS', id, dengan });
  return hasil;
}

/** Bentrok setiap baris dengan baris lain dan dengan sesi yang sudah ada. Hasilnya sejajar dengan `baris`; sesi yang sudah ada tidak dibandingkan satu sama lain. */
export function cariBentrok(baris: readonly JadwalSesi[], ada: readonly SesiAda[]): Bentrok[][] {
  return baris.map((b, i) => [
    ...baris.flatMap((lain, j) => (i === j ? [] : bentrokDua(b, lain, { baris: j }))),
    ...ada.flatMap((s) => bentrokDua(b, s, { sesiId: s.id })),
  ]);
}
