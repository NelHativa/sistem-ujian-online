// Keluarga sesi (sesi Reguler beserta semua susulannya) per tahun ajaran. Dipakai ekspor nilai setahun dan purge, supaya cakupan keduanya sama.
import { periodeSesi, type Periode, type PeriodeTersimpan } from './aturanPeriode';
import { prisma } from './db';
import { daftarPeriode } from './periode';

export type SesiRingkas = { id: number; sesiIndukId: number | null; mulai: Date };
/** `utuh` false bila induk susulannya tidak ditemukan atau rantainya melingkar, sehingga tahun ajarannya tidak pasti. */
export type KeluargaSesi = { induk: SesiRingkas; sesi: SesiRingkas[]; periode: Periode; utuh: boolean };

/** Benar untuk teks "2026/2027" (dua tahun berurutan). */
export function tahunAjaranSah(nilai: unknown): nilai is string {
  const m = typeof nilai === 'string' ? /^(\d{4})\/(\d{4})$/.exec(nilai) : null;
  return m !== null && Number(m[2]) === Number(m[1]) + 1;
}

/** Periode satu keluarga mengikuti tanggal sesi Reguler induknya, bukan tanggal susulannya. Urut jam mulai induk. */
export function kelompokkanKeluarga(semua: readonly SesiRingkas[], daftar: readonly PeriodeTersimpan[]): KeluargaSesi[] {
  const perId = new Map(semua.map((s) => [s.id, s]));
  const keluarga = new Map<number, KeluargaSesi>();
  for (const s of semua) {
    let induk = s;
    const dilalui = new Set([s.id]);
    while (induk.sesiIndukId !== null) {
      const atas = perId.get(induk.sesiIndukId);
      if (!atas || dilalui.has(atas.id)) break;
      dilalui.add(atas.id);
      induk = atas;
    }
    const k = keluarga.get(induk.id) ?? { induk, sesi: [], periode: periodeSesi(induk, daftar), utuh: induk.sesiIndukId === null };
    k.sesi.push(s);
    keluarga.set(induk.id, k);
  }
  return [...keluarga.values()].sort((a, b) => a.induk.mulai.getTime() - b.induk.mulai.getTime() || a.induk.id - b.induk.id);
}

async function semuaKeluarga() {
  const [sesi, daftar] = await Promise.all([prisma.sesiUjian.findMany({ select: { id: true, sesiIndukId: true, mulai: true } }), daftarPeriode()]);
  return { daftar, keluarga: kelompokkanKeluarga(sesi, daftar) };
}

export async function keluargaTahunAjaran(tahunAjaran: string): Promise<KeluargaSesi[]> {
  return (await semuaKeluarga()).keluarga.filter((k) => k.periode.tahunAjaran === tahunAjaran);
}

/** Tahun ajaran dari Pengaturan periode dan dari sesi yang ada, terbaru dulu, beserta jumlah sesinya. */
export async function daftarTahunAjaran(): Promise<{ tahunAjaran: string; jumlahSesi: number }[]> {
  const { daftar, keluarga } = await semuaKeluarga();
  const jumlah = new Map(daftar.map((p) => [p.tahunAjaran, 0]));
  for (const k of keluarga) jumlah.set(k.periode.tahunAjaran, (jumlah.get(k.periode.tahunAjaran) ?? 0) + k.sesi.length);
  return [...jumlah].map(([tahunAjaran, jumlahSesi]) => ({ tahunAjaran, jumlahSesi })).sort((a, b) => (a.tahunAjaran < b.tahunAjaran ? 1 : -1));
}
