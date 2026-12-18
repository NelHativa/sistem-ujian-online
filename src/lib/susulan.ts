// Pemeriksaan peserta sesi susulan di database (SUS-01..03, P3-01, P3-02). Aturan murninya di aturanSusulan.ts.
import type { Prisma } from '@prisma/client';
import { daftarPeriode, periodeSesi } from './periode';
import { alasanTolakSusulan, barisTerakhir, type AlasanTolakSusulan, type BarisSusulan } from './aturanSusulan';
import { prisma } from './db';

export type HasilCalonSusulan = { siswaId: number; nama: string; kelasId: number | null; alasan: AlasanTolakSusulan | null };

type SesiInduk = { id: number; mulai: Date; paket: { mapelId: number; jenisUjian: string; tingkat: string } };

/**
 * Menilai setiap siswa terhadap aturan susulan untuk sesi Reguler `induk`. Keluarga sesi = induk ditambah semua susulannya.
 * `kelasId` adalah kelas saat ujian dari keikutsertaan terakhir siswa (null bila bukan peserta).
 */
export async function nilaiCalonSusulan(induk: SesiInduk, siswaIds: number[], db: Prisma.TransactionClient | typeof prisma = prisma): Promise<HasilCalonSusulan[]> {
  if (!siswaIds.length) return [];
  const [daftar, susulan, siswa] = await Promise.all([
    daftarPeriode(db),
    db.sesiUjian.findMany({ where: { sesiIndukId: induk.id }, select: { id: true } }),
    db.siswa.findMany({ where: { id: { in: siswaIds } }, select: { id: true, nama: true, status: true } }),
  ]);
  const keluargaIds = [induk.id, ...susulan.map((s) => s.id)];
  const [pesertaKeluarga, pesertaSetara] = await Promise.all([
    db.pesertaSesi.findMany({
      where: { sesiId: { in: keluargaIds }, siswaId: { in: siswaIds } },
      select: { id: true, siswaId: true, kelasId: true, kehadiran: true, jamKumpul: true },
    }),
    db.pesertaSesi.findMany({
      where: {
        siswaId: { in: siswaIds },
        jamKumpul: { not: null },
        sesiId: { notIn: keluargaIds },
        sesi: { paket: { mapelId: induk.paket.mapelId, jenisUjian: induk.paket.jenisUjian, tingkat: induk.paket.tingkat } },
      },
      select: { siswaId: true, sesi: { select: { mulai: true, sesiIndukId: true } } },
    }),
  ]);
  // Susulan memakai periode sesi Reguler induknya.
  const indukSetaraIds = [...new Set(pesertaSetara.map((p) => p.sesi.sesiIndukId).filter((id): id is number => id !== null))];
  const mulaiInduk = new Map((await db.sesiUjian.findMany({ where: { id: { in: indukSetaraIds } }, select: { id: true, mulai: true } })).map((s) => [s.id, s.mulai]));
  const periodeInduk = periodeSesi(induk, daftar);

  return siswaIds.map((id) => {
    const s = siswa.find((x) => x.id === id);
    if (!s) return { siswaId: id, nama: `#${id}`, kelasId: null, alasan: 'BUKAN_PESERTA' as const };
    const keluarga: BarisSusulan[] = pesertaKeluarga
      .filter((p) => p.siswaId === id)
      .map((p) => ({ pesertaId: p.id, siswaId: id, kelasId: p.kelasId, kehadiran: p.kehadiran, jamKumpul: p.jamKumpul }));
    const kumpulSetara = pesertaSetara.filter((p) => p.siswaId === id).map((p) => (p.sesi.sesiIndukId !== null ? (mulaiInduk.get(p.sesi.sesiIndukId) ?? p.sesi.mulai) : p.sesi.mulai));
    const alasan = alasanTolakSusulan({ siswa: s, keluarga, kumpulSetara, periodeInduk, daftarPeriode: daftar });
    return { siswaId: id, nama: s.nama, kelasId: barisTerakhir(keluarga)?.kelasId ?? null, alasan };
  });
}

/** Siswa yang layak ditawarkan di halaman susulan: tidak hadir terakhir kali dan lolos semua aturan, hanya dari kelas dalam `grupIds` admin. Urut kelas saat ujian, lalu nomor urut. */
export async function calonSusulan(induk: SesiInduk, grupIds: number[]) {
  const peserta = await prisma.pesertaSesi.findMany({
    where: { sesi: { OR: [{ id: induk.id }, { sesiIndukId: induk.id }] }, kehadiran: 'TIDAK_HADIR' },
    select: { siswaId: true },
  });
  const layak = (await nilaiCalonSusulan(induk, [...new Set(peserta.map((p) => p.siswaId))])).filter((h) => h.alasan === null);
  const [siswa, kelas] = await Promise.all([
    prisma.siswa.findMany({ where: { id: { in: layak.map((h) => h.siswaId) } }, select: { id: true, nama: true, noUrut: true } }),
    prisma.kelas.findMany({ where: { id: { in: layak.map((h) => h.kelasId).filter((k): k is number => k !== null) }, grupId: { in: grupIds } }, select: { id: true, nama: true } }),
  ]);
  const kelasSiswa = new Map(layak.map((h) => [h.siswaId, h.kelasId]));
  const namaKelas = new Map(kelas.map((k) => [k.id, k.nama]));
  return siswa
    .filter((s) => namaKelas.has(kelasSiswa.get(s.id) ?? 0))
    .map((s) => ({ ...s, kelasId: kelasSiswa.get(s.id) ?? 0, kelas: namaKelas.get(kelasSiswa.get(s.id) ?? 0) ?? '' }))
    .sort((a, b) => a.kelasId - b.kelasId || a.noUrut - b.noUrut);
}
