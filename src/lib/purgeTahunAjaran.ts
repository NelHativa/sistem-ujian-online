// Purge tahun ajaran (Raka #9): menghapus PERMANEN jawaban, foto hitungan, log, dan rincian koreksi satu tahun ajaran yang sudah berakhir.
// Yang tetap disimpan: Nilai Akhir, PesertaSesi, SesiUjian, berita acara, paket soal beserta gambarnya, dan semua Siswa.
import type { Prisma } from '@prisma/client';
import { alasanTolakPurge } from './aturanPurge';
import { prisma } from './db';
import { GalatApi } from './galatApi';
import { kelompokkanKeluarga, keluargaTahunAjaran, type KeluargaSesi } from './keluargaSesi';
import { tulisLog, type KonteksReq } from './log';
import { hapusLampiran } from './penyimpanan';
import { daftarPeriode } from './periode';

type Db = Prisma.TransactionClient | typeof prisma;

/** Keluarga sesi yang tidak dipurge. `belumDinilai` = peserta yang ikut ujian tetapi belum punya Nilai Akhir. */
export type SesiDilewati = { sesiId: number; mulai: string; mapel: string; jenis: string; kelas: string; belumDinilai: number; alasan: string };
export type JumlahRincian = { sesi: number; jawaban: number; lampiran: number; log: number; koreksi: number };
/** `rentang`: jam mulai sesi pertama dan terakhir yang akan dihapus rinciannya (null bila tidak ada), supaya salah pilih tahun mudah terlihat. */
export type RingkasanPurge = {
  tahunAjaran: string;
  alasanTolak: string | null;
  siap: JumlahRincian;
  rentang: { dari: string; sampai: string } | null;
  sudahDihapus: number;
  dilewati: SesiDilewati[];
};

type StatusKeluarga = { keluarga: KeluargaSesi; keadaan: 'SIAP' | 'SUDAH' } | { keluarga: KeluargaSesi; keadaan: 'LEWATI'; info: SesiDilewati };

const adaRincianKoreksi: Prisma.NilaiWhereInput = { OR: [{ poinEsai: { not: {} } }, { catatan: { not: null } }] };

/** Satu keluarga dipurge utuh atau tidak sama sekali: satu sesi terbuka atau satu nilai kosong membuat seluruh keluarganya dilewati. */
async function periksaKeluarga(db: Db, keluarga: readonly KeluargaSesi[]): Promise<StatusKeluarga[]> {
  const ids = keluarga.flatMap((k) => k.sesi.map((s) => s.id));
  const [sesi, belum] = await Promise.all([
    db.sesiUjian.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        ditutupAt: true,
        rincianDihapusAt: true,
        paket: { select: { jenisUjian: true, mapel: { select: { nama: true } } } },
        kelas: { select: { kelas: { select: { nama: true } } } },
      },
    }),
    db.pesertaSesi.groupBy({
      by: ['sesiId'],
      // "Ikut ujian" juga berarti punya jawaban atau lampiran walau jam masuknya kosong, supaya pekerjaan yang belum dinilai tidak terhapus.
      where: {
        sesiId: { in: ids },
        AND: [{ OR: [{ jamMasuk: { not: null } }, { jawaban: { some: {} } }, { lampiran: { some: {} } }] }, { OR: [{ nilai: { is: null } }, { nilai: { is: { nilaiAkhir: null } } }] }],
      },
      _count: { _all: true },
    }),
  ]);
  const perId = new Map(sesi.map((s) => [s.id, s]));
  const belumPerSesi = new Map(belum.map((b) => [b.sesiId, b._count._all]));

  return keluarga.map((k): StatusKeluarga => {
    const anggota = k.sesi.flatMap((s) => perId.get(s.id) ?? []);
    if (anggota.length > 0 && anggota.every((s) => s.rincianDihapusAt)) return { keluarga: k, keadaan: 'SUDAH' };
    const belumDinilai = k.sesi.reduce((n, s) => n + (belumPerSesi.get(s.id) ?? 0), 0);
    const alasan: string[] = [];
    if (!k.utuh || anggota.length !== k.sesi.length) alasan.push('sesi Reguler induknya tidak ditemukan');
    if (anggota.some((s) => !s.ditutupAt)) alasan.push('ada sesi yang belum ditutup');
    if (belumDinilai > 0) alasan.push(`${belumDinilai} peserta belum punya Nilai Akhir`);
    if (alasan.length === 0) return { keluarga: k, keadaan: 'SIAP' };
    const induk = perId.get(k.induk.id);
    return {
      keluarga: k,
      keadaan: 'LEWATI',
      info: {
        sesiId: k.induk.id,
        mulai: k.induk.mulai.toISOString(),
        mapel: induk?.paket.mapel.nama ?? '',
        jenis: induk?.paket.jenisUjian ?? '',
        kelas: [...new Set(anggota.flatMap((s) => s.kelas.map((x) => x.kelas.nama)))].sort().join(', '),
        belumDinilai,
        alasan: alasan.join('; '),
      },
    };
  });
}

/** Hitungan sebelum purge, tanpa mengubah apa pun. Tahun ajaran selalu disebut pemanggil; tidak ada nilai bawaan. */
export async function ringkasPurge(tahunAjaran: string, now: Date): Promise<RingkasanPurge> {
  const [daftar, keluarga] = await Promise.all([daftarPeriode(), keluargaTahunAjaran(tahunAjaran)]);
  const status = await periksaKeluarga(prisma, keluarga);
  const sesiSiap = status.filter((s) => s.keadaan === 'SIAP').flatMap((s) => s.keluarga.sesi);
  const ids = sesiSiap.map((s) => s.id);
  const mulai = sesiSiap.map((s) => s.mulai.toISOString()).sort();
  const peserta = { sesiId: { in: ids } };
  const [jawaban, lampiran, [{ log }], koreksi] = await Promise.all([
    prisma.jawaban.count({ where: { peserta } }),
    prisma.lampiranHitungan.count({ where: { peserta } }),
    // Subquery, bukan daftar id peserta: setahun bisa lebih dari 32.767 peserta, batas parameter satu query PostgreSQL.
    prisma.$queryRaw<[{ log: number }]>`SELECT count(*)::int AS log FROM "LogAktivitas"
      WHERE "sesiId" = ANY(${ids}::int[]) OR "pesertaId" IN (SELECT id FROM "PesertaSesi" WHERE "sesiId" = ANY(${ids}::int[]))`,
    prisma.nilai.count({ where: { peserta, ...adaRincianKoreksi } }),
  ]);
  return {
    tahunAjaran,
    alasanTolak: alasanTolakPurge(tahunAjaran, daftar, now),
    siap: { sesi: ids.length, jawaban, lampiran, log, koreksi },
    rentang: mulai.length > 0 ? { dari: mulai[0], sampai: mulai[mulai.length - 1] } : null,
    sudahDihapus: status.filter((s) => s.keadaan === 'SUDAH').reduce((n, s) => n + s.keluarga.sesi.length, 0),
    dilewati: status.flatMap((s) => (s.keadaan === 'LEWATI' ? [s.info] : [])),
  };
}

export type HasilPurge = { dihapus: JumlahRincian; fileGagal: string[]; sisa: RingkasanPurge };

export type PelakuPurge = { adminId: number; ctx: KonteksReq };

/** Lama satu permintaan purge. Setahun penuh butuh beberapa menit, jadi klien mengulang permintaannya sampai `sisa.siap` habis. */
const ANGGARAN_PURGE_MS = 20_000;

/**
 * Menghapus rincian sesi `tahunAjaran` yang siap, sampai habis atau sampai anggaran waktunya habis (diperiksa di antara keluarga, minimal satu
 * keluarga dicoba). Satu transaksi per keluarga sesi; file di disk dihapus setelah transaksinya berhasil. Keluarga yang gagal tidak menghentikan
 * yang lain dan, seperti yang belum sempat diproses, tampil di `sisa.siap`. Aman dijalankan ulang.
 */
export async function purgeTahunAjaran(tahunAjaran: string, now: Date, pelaku: PelakuPurge, anggaranMs = ANGGARAN_PURGE_MS): Promise<HasilPurge> {
  const batas = performance.now() + anggaranMs;
  const tolak = alasanTolakPurge(tahunAjaran, await daftarPeriode(), now);
  if (tolak) throw new GalatApi(409, tolak);
  const dihapus: JumlahRincian = { sesi: 0, jawaban: 0, lampiran: 0, log: 0, koreksi: 0 };
  const fileGagal: string[] = [];
  const siap = (await periksaKeluarga(prisma, await keluargaTahunAjaran(tahunAjaran))).filter((s) => s.keadaan === 'SIAP');
  for (const { keluarga } of siap) {
    const { induk } = keluarga;
    const hasil = await purgeKeluarga(tahunAjaran, induk.id, now, pelaku).catch((e: unknown) => {
      console.error(`Purge ${tahunAjaran}: keluarga sesi ${induk.id} gagal dan dilewati.`, e);
      return null;
    });
    if (hasil) for (const k of Object.keys(dihapus) as (keyof JumlahRincian)[]) dihapus[k] += hasil.jumlah[k];
    for (const f of hasil?.file ?? []) {
      try {
        await hapusLampiran(f.sesiId, f.namaFile);
      } catch (e) {
        console.error(`Purge ${tahunAjaran}: file lampiran ${f.sesiId}/${f.namaFile} gagal dihapus.`, e);
        fileGagal.push(`lampiran/${f.sesiId}/${f.namaFile}`);
      }
    }
    if (performance.now() >= batas) break;
  }
  return { dihapus, fileGagal, sisa: await ringkasPurge(tahunAjaran, now) };
}

/**
 * Purge satu keluarga sesi. Semua syarat dihitung ulang di dalam transaksi, setelah tabel Periode dan baris sesinya dikunci:
 * tahun ajaran, sudah berakhir, semua sesi ditutup, dan semua peserta yang ikut punya Nilai Akhir. Null bila tidak (lagi) memenuhi syarat.
 * Kunci baris sesi juga menahan route nilai (`kunciRincianSesi()`), unggahan lampiran, dan pembuatan susulan. Log purge ditulis di transaksi yang
 * sama, jadi setiap penghapusan selalu tercatat.
 */
async function purgeKeluarga(tahunAjaran: string, indukId: number, now: Date, pelaku: PelakuPurge) {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`LOCK TABLE "Periode" IN SHARE MODE`;
      await tx.$queryRaw`SELECT id FROM "SesiUjian" WHERE id = ${indukId} FOR UPDATE`;
      const daftar = await daftarPeriode(tx);
      if (alasanTolakPurge(tahunAjaran, daftar, now)) return null;
      const semua = await tx.sesiUjian.findMany({ select: { id: true, sesiIndukId: true, mulai: true } });
      const keluarga = kelompokkanKeluarga(semua, daftar).find((k) => k.induk.id === indukId);
      if (!keluarga || keluarga.periode.tahunAjaran !== tahunAjaran) return null;
      const ids = keluarga.sesi.map((s) => s.id);
      await tx.$queryRaw`SELECT id FROM "SesiUjian" WHERE id = ANY(${ids}::int[]) ORDER BY id FOR UPDATE`;
      const [status] = await periksaKeluarga(tx, [keluarga]);
      if (status.keadaan !== 'SIAP') return null;

      const pesertaIds = (await tx.pesertaSesi.findMany({ where: { sesiId: { in: ids } }, select: { id: true } })).map((p) => p.id);
      // #17: ringkasan Pantau berasal dari jawaban dan log yang dihapus di bawah. Dikosongkan lebih dulu supaya urutan kuncinya PesertaSesi → Jawaban,
      // sama dengan route jawaban.
      await tx.$executeRaw`UPDATE "PesertaSesi" SET "jumlahDijawab" = 0, "aktivitasKode" = NULL, "aktivitasWaktu" = NULL
        WHERE id = ANY(${pesertaIds}::int[]) AND ("jumlahDijawab" <> 0 OR "aktivitasKode" IS NOT NULL OR "aktivitasWaktu" IS NOT NULL)`;
      const jawaban = await tx.jawaban.deleteMany({ where: { pesertaId: { in: pesertaIds } } });
      // Hanya file dari baris yang benar-benar terhapus yang nanti dihapus dari disk.
      const file = await tx.$queryRaw<{ sesiId: number; namaFile: string }[]>`DELETE FROM "LampiranHitungan" l USING "PesertaSesi" p
        WHERE l."pesertaId" = p.id AND p.id = ANY(${pesertaIds}::int[]) RETURNING p."sesiId", l."namaFile"`;
      const log = await tx.logAktivitas.deleteMany({ where: { OR: [{ sesiId: { in: ids } }, { pesertaId: { in: pesertaIds } }] } });
      // SQL langsung supaya updatedAt (kapan nilai terakhir diisi) tidak ikut berubah.
      const koreksi = await tx.$executeRaw`UPDATE "Nilai" SET "poinEsai" = '{}'::jsonb, catatan = NULL
        WHERE "pesertaId" = ANY(${pesertaIds}::int[]) AND ("poinEsai" <> '{}'::jsonb OR catatan IS NOT NULL)`;
      const sesi = await tx.sesiUjian.updateMany({ where: { id: { in: ids }, rincianDihapusAt: null }, data: { rincianDihapusAt: now } });
      const jumlah: JumlahRincian = { sesi: sesi.count, jawaban: jawaban.count, lampiran: file.length, log: log.count, koreksi };
      // Sengaja tanpa sesiId, supaya catatannya tidak ikut terhapus pada purge berikutnya.
      await tulisLog(tx, { kode: 'PURGE_TAHUN_AJARAN', aktorTipe: 'ADMIN', aktorId: pelaku.adminId, data: { tahunAjaran, ...jumlah }, ctx: pelaku.ctx });
      return { jumlah, file };
    },
    { maxWait: 15_000, timeout: 120_000 },
  );
}
