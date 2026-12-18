// Pratinjau dan penerapan kenaikan kelas di database. Aturan barisnya murni di kenaikanKelas.ts.
import { prisma } from './db';
import type { GalatBaris } from './imporDataMaster';
import {
  barisTerisiKenaikan,
  periksaKenaikan,
  ringkasKenaikan,
  susunPembaruan,
  type AnggotaKelas,
  type KelasKenaikan,
  type KonteksKenaikan,
  type RingkasanKenaikan,
  type StatusKenaikan,
} from './kenaikanKelas';
import { tulisLog, type KonteksReq } from './log';

type Db = Pick<typeof prisma, 'siswa' | 'kelas' | 'pesertaSesi'>;

export type LaporanKenaikan = {
  jumlahBaris: number;
  jumlahValid: number;
  galat: GalatBaris[];
  ringkasan: RingkasanKenaikan;
  /** Siswa aktif yang tidak ada di berkas: hanya peringatan, datanya tidak diubah. */
  tidakAda: { nis: string; nama: string; kelas: string }[];
};

const nisDiBerkas = (baris: readonly string[][]) => [...new Set(baris.map((sel) => (sel[0] ?? '').trim()).filter((nis) => nis !== ''))];

/** Data untuk memeriksa berkas, hanya untuk NIS yang ada di berkas. */
async function muatKonteks(db: Db, baris: readonly string[][]): Promise<KonteksKenaikan & { kelas: KelasKenaikan[] }> {
  const [siswa, kelas] = await Promise.all([
    db.siswa.findMany({ where: { nis: { in: nisDiBerkas(baris) } }, select: { id: true, nis: true, nisn: true, nama: true, status: true, kelasId: true } }),
    db.kelas.findMany({ select: { id: true, nama: true, tingkat: true } }),
  ]);
  const terbuka = await db.pesertaSesi.findMany({
    where: { siswaId: { in: siswa.map((s) => s.id) }, sesi: { ditutupAt: null } },
    select: { siswaId: true },
    distinct: ['siswaId'],
  });
  return { siswa, kelas, pesertaTerbuka: new Set(terbuka.map((p) => p.siswaId)) };
}

export async function pratinjauKenaikan(baris: readonly string[][]): Promise<LaporanKenaikan> {
  const [konteks, aktif] = await Promise.all([
    muatKonteks(prisma, baris),
    prisma.siswa.findMany({ where: { status: 'AKTIF' }, select: { nis: true, nama: true, kelas: { select: { nama: true } } }, orderBy: [{ kelas: { nama: 'asc' } }, { noUrut: 'asc' }] }),
  ]);
  const { valid, galat } = periksaKenaikan(baris, konteks);
  const diBerkas = new Set(nisDiBerkas(baris));
  return {
    jumlahBaris: barisTerisiKenaikan(baris).length,
    jumlahValid: valid.length,
    galat,
    ringkasan: ringkasKenaikan(valid, konteks.kelas),
    tidakAda: aktif.filter((s) => !diBerkas.has(s.nis)).map((s) => ({ nis: s.nis, nama: s.nama, kelas: s.kelas.nama })),
  };
}

export type HasilTerap = { galat: GalatBaris[] } | { galat: null; jumlah: number; perStatus: Record<StatusKenaikan, number> };

/**
 * Menerapkan semua baris dalam satu transaksi, atau tidak sama sekali bila ada satu galat. Siswa di berkas dan siswa di kelas yang disebut berkas
 * dikunci lebih dulu, lalu berkas diperiksa ulang: bila dua admin menyimpan bersamaan, yang kedua membaca kelas yang sudah berubah dan ditolak.
 */
export async function terapkanKenaikan(baris: readonly string[][], pelaku: { adminId: number; ctx: KonteksReq }): Promise<HasilTerap> {
  return prisma.$transaction(
    async (tx): Promise<HasilTerap> => {
      const namaKelas = [...new Set(baris.flatMap((sel) => [(sel[3] ?? '').trim(), (sel[5] ?? '').trim()]).filter((nama) => nama !== ''))];
      await tx.$queryRaw`SELECT id FROM "Siswa" WHERE nis = ANY(${nisDiBerkas(baris)}::text[])
        OR "kelasId" IN (SELECT id FROM "Kelas" WHERE nama = ANY(${namaKelas}::text[])) ORDER BY id FOR UPDATE`;

      const konteks = await muatKonteks(tx, baris);
      const { valid, galat } = periksaKenaikan(baris, konteks);
      if (galat.length > 0) return { galat };

      const kelasTerlibat = [...new Set(valid.flatMap((v) => [v.kelasLamaId, v.kelasBaruId]))];
      // Dikunci lagi saat dibaca: siswa yang baru masuk ke kelas ini setelah kunci pertama ikut disusun ulang, dan pemindahannya tidak boleh tertimpa.
      const aktif = await tx.$queryRaw<AnggotaKelas[]>`SELECT id, nama, nis, "kelasId", "noUrut" FROM "Siswa"
        WHERE status = 'AKTIF' AND "kelasId" = ANY(${kelasTerlibat}::int[]) ORDER BY id FOR UPDATE`;
      const pembaruan = susunPembaruan(valid, aktif);
      if (pembaruan.length > 0) {
        await tx.$executeRaw`UPDATE "Siswa" s SET "kelasId" = d.kelas, "noUrut" = d.urut, status = d.status::"StatusSiswa"
          FROM unnest(${pembaruan.map((p) => p.id)}::int[], ${pembaruan.map((p) => p.kelasId)}::int[], ${pembaruan.map((p) => p.noUrut)}::int[], ${pembaruan.map((p) => p.status)}::text[]) AS d(id, kelas, urut, status)
          WHERE s.id = d.id`;
      }
      const tidakAktif = pembaruan.filter((p) => p.status !== 'AKTIF').map((p) => p.id);
      await tx.sesiLogin.updateMany({ where: { akunTipe: 'SISWA', akunId: { in: tidakAktif }, aktif: true }, data: { aktif: false } });

      const { perStatus } = ringkasKenaikan(valid, konteks.kelas);
      await tulisLog(tx, { kode: 'KENAIKAN_KELAS', aktorTipe: 'ADMIN', aktorId: pelaku.adminId, data: { jumlah: valid.length, ...perStatus }, ctx: pelaku.ctx });
      return { galat: null, jumlah: valid.length, perStatus };
    },
    { maxWait: 15_000, timeout: 60_000 },
  );
}
