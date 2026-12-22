// Skor saran (NILAI-03, NILAI-04).
import type { Prisma } from '@prisma/client';
import { poinEsaiDariJson } from './kolomJson';

export type SoalNilai = {
  id: number;
  nomor: number;
  tipe: string;
  bobot: number;
  opsi: { id: number; benar: boolean }[];
};

/**
 * Isi `Jawaban.isi` dari kolom Json. Nilainya sudah berupa nilai JS, jadi tidak perlu di-parse; null atau undefined dibaca sebagai tidak dijawab.
 * P3-41: dulu bernama `parseIsi()`, sisa masa SQLite saat isinya masih teks JSON.
 */
export function bacaIsi(isi: Prisma.JsonValue | undefined): unknown {
  return isi ?? null;
}

/** Satu-satunya aturan "soal sudah dijawab", dipakai penilaian, layar ujian siswa (`terjawab()`), dan versi SQL-nya di `ringkasanPantau.ts` (P3-24). */
export function sudahDijawab(tipe: string, isi: unknown) {
  if (isi == null) return false;
  if (tipe === 'PGK') return Array.isArray(isi) && isi.length > 0;
  if (tipe === 'ESAI') return typeof isi === 'string' && isi.trim().length > 0;
  return typeof isi === 'number';
}

/** true/false untuk soal objektif, null untuk esai. */
export function cekBenar(soal: SoalNilai, isi: unknown): boolean | null {
  if (soal.tipe === 'ESAI') return null;
  const kunci = soal.opsi.filter((o) => o.benar).map((o) => o.id).sort((a, b) => a - b);
  if (soal.tipe === 'PGK') {
    if (!Array.isArray(isi)) return false;
    const pilih = [...new Set(isi as number[])].sort((a, b) => a - b);
    return pilih.length === kunci.length && pilih.every((v, i) => v === kunci[i]);
  }
  return typeof isi === 'number' && kunci.length === 1 && kunci[0] === isi;
}

/** Aturan skor yang melekat pada paket soal (hanya bisa diubah saat paket Draf). */
export type AturanSkor = { pgkParsial: boolean };

/**
 * Poin soal objektif; null untuk esai. Satu-satunya sumber skor per soal (rekap, Excel, halaman koreksi).
 * - PGK dengan skor sebagian (PaketSoal.pgkParsial): bobot × max(0, (benar dipilih − salah dipilih) ÷ jumlah kunci).
 *   Pilihan ganda kembar dihitung sekali; id yang bukan kunci dihitung salah.
 * - Selain itu (PG, BS, PGK tanpa skor sebagian): bobot penuh bila jawaban persis sama dengan kunci, selain itu 0.
 */
export function skorSoal(soal: SoalNilai, isi: unknown, aturan: AturanSkor): number | null {
  if (soal.tipe === 'ESAI') return null;
  if (soal.tipe !== 'PGK' || !aturan.pgkParsial) return cekBenar(soal, isi) ? soal.bobot : 0;
  const kunci = new Set(soal.opsi.filter((o) => o.benar).map((o) => o.id));
  if (!Array.isArray(isi) || !kunci.size) return 0;
  let benar = 0;
  let salah = 0;
  for (const v of new Set(isi)) {
    if (kunci.has(v)) benar++;
    else salah++;
  }
  return (soal.bobot * Math.max(0, benar - salah)) / kunci.size;
}

export function hitungNilai(
  soal: SoalNilai[],
  jawaban: Map<number, unknown>,
  poinEsai: Record<string, number>,
  aturan: AturanSkor,
) {
  let totalBobot = 0;
  let totalObjektif = 0;
  let skorObjektif = 0;
  let poinEsaiTotal = 0;
  let dijawab = 0;
  let adaEsai = false;
  let esaiDinilaiSemua = true;
  for (const s of soal) {
    totalBobot += s.bobot;
    const isi = jawaban.get(s.id);
    if (sudahDijawab(s.tipe, isi)) dijawab++;
    if (s.tipe === 'ESAI') {
      adaEsai = true;
      const p = poinEsai[String(s.id)];
      if (typeof p === 'number') poinEsaiTotal += Math.min(Math.max(p, 0), s.bobot);
      else esaiDinilaiSemua = false;
    } else {
      totalObjektif += s.bobot;
      skorObjektif += skorSoal(s, isi, aturan) ?? 0;
    }
  }
  const diperoleh = skorObjektif + poinEsaiTotal;
  const nilaiSaran = totalBobot > 0 ? Math.round((diperoleh / totalBobot) * 100) : 0;
  // Skor objektif bisa pecahan (skor sebagian PGK): dibulatkan 2 desimal untuk tampilan; nilai saran memakai angka utuhnya.
  return { totalBobot, totalObjektif, skorObjektif: Math.round(skorObjektif * 100) / 100, poinEsaiTotal, dijawab, nilaiSaran, adaEsai, esaiDinilaiSemua };
}

/** NILAI-05: bilangan bulat 0–100, desimal (85,5 / 85.5) dan di luar rentang ditolak. */
export function validasiNilaiAkhir(input: unknown): { ok: true; nilai: number | null } | { ok: false; pesan: string } {
  if (input === null || input === '' || input === undefined) return { ok: true, nilai: null };
  const s = String(input).trim();
  if (!/^\d+$/.test(s)) return { ok: false, pesan: 'Nilai Akhir harus bilangan bulat tanpa koma (0–100).' };
  const n = Number(s);
  if (n < 0 || n > 100) return { ok: false, pesan: 'Nilai Akhir harus di antara 0 dan 100.' };
  return { ok: true, nilai: n };
}

/** NILAI-04: poin esai dari guru. null = belum dinilai; selain itu angka 0..bobot (desimal boleh). */
export function validasiPoinEsai(poin: unknown, bobot: number): { ok: true; poin: number | null } | { ok: false; pesan: string } {
  if (poin === null) return { ok: true, poin: null };
  if (typeof poin !== 'number' || !Number.isFinite(poin) || poin < 0 || poin > bobot) return { ok: false, pesan: `Poin esai harus di antara 0 dan ${bobot}.` };
  return { ok: true, poin };
}

/**
 * Koreksi per nomor: ganti poin satu soal di Nilai.poinEsai tanpa menyentuh soal lain; null menghapusnya (belum dinilai).
 * Kolom dibaca dengan poinEsaiDariJson() seperti rekap, dan hasilnya objek baru yang disimpan apa adanya (tanpa JSON.stringify).
 */
export function gantiPoinEsai(nilai: Prisma.JsonValue | undefined, soalId: number, poin: number | null) {
  const poinEsai = poinEsaiDariJson(nilai);
  const kunci = String(soalId);
  const lama = poinEsai[kunci] ?? null;
  if (poin === null) delete poinEsai[kunci];
  else poinEsai[kunci] = poin;
  return { poinEsai, lama };
}
