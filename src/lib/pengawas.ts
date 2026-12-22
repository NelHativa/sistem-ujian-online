import type { Prisma } from '@prisma/client';
import { parseRekap } from './beritaAcara';
import { prisma } from './db';
import { GalatApi } from './galatApi';
import { aksesGuru } from './guruApi';
import { bilanganUnik } from './validasiSesi';

const includeSesi = {
  kelas: { include: { kelas: true } },
  paket: { include: { mapel: true, guru: true } },
  pengawas: { include: { guru: true } },
  beritaAcara: true,
} as const;

/** Semua guru beserta mapel yang diajarnya, untuk pilihan pengawas di form admin. */
export async function daftarGuruPilihan() {
  const guru = await prisma.guru.findMany({ include: { penugasan: { include: { mapel: true } } }, orderBy: { nama: 'asc' } });
  return guru.map((g) => ({ id: g.id, nama: g.nama, mapel: [...new Set(g.penugasan.map((p) => p.mapel.nama))].join(', ') }));
}

/** Pengawas sesi: daftar guruId yang benar-benar ada (boleh kosong, bisa diatur belakangan di layar Pantau). */
export async function validasiPengawas(input: unknown, db: Prisma.TransactionClient | typeof prisma = prisma) {
  const ids = bilanganUnik(input);
  if (!ids.length) return [];
  const ada = await db.guru.findMany({ where: { id: { in: ids } }, select: { id: true } });
  if (ada.length !== ids.length) throw new GalatApi(400, 'Ada guru pengawas yang tidak ditemukan.');
  return ids;
}

/** Sesi yang diawasi guru ini (cek penugasan pengawas); null bila tidak ada atau bukan pengawasnya. */
export async function sesiDiawasi(sesiId: number, guruId: number) {
  const tugas = await prisma.pengawasSesi.findUnique({ where: { sesiId_guruId: { sesiId, guruId } } });
  if (!tugas) return null;
  return prisma.sesiUjian.findUnique({ where: { id: sesiId }, include: includeSesi });
}

/**
 * Guard API pengawas: hanya guru yang ditugaskan admin sebagai pengawas sesi ini.
 * Pengawas memantau peserta, tidak pernah mendapat isi soal maupun hak mengubah paket.
 */
export async function aksesSesiPengawas(sesiId: number) {
  const a = await aksesGuru();
  const sesi = await sesiDiawasi(sesiId, a.guru.id);
  if (!sesi) throw new GalatApi(403, 'Anda tidak ditugaskan sebagai pengawas sesi ini.');
  return { ...a, sesi };
}

/** Data lengkap untuk halaman cetak berita acara (dipakai guru pengawas dan admin). */
export async function dataCetakBeritaAcara(sesiId: number) {
  const sesi = await prisma.sesiUjian.findUnique({ where: { id: sesiId }, include: includeSesi });
  if (!sesi?.beritaAcara) return null;
  const ba = sesi.beritaAcara;
  const pengisi = ba.diisiOlehId ? await prisma.guru.findUnique({ where: { id: ba.diisiOlehId }, select: { nama: true } }) : null;
  return {
    mapel: sesi.paket.mapel.nama,
    jenisUjian: sesi.paket.jenisUjian,
    tipe: sesi.tipe,
    kelas: sesi.kelas.map((k) => k.kelas.nama),
    mulai: sesi.mulai,
    selesai: sesi.selesai,
    pengawas: sesi.pengawas.map((p) => ({ nama: p.guru.nama, nomor: `${p.guru.jenisNomor} ${p.guru.nomorInduk}` })),
    ruang: ba.ruang,
    catatan: ba.catatan,
    status: ba.status,
    finalAt: ba.finalAt,
    updatedAt: ba.updatedAt,
    pengisi: pengisi?.nama ?? null,
    rekap: parseRekap(ba.rekap),
  };
}

export type DataCetakBeritaAcara = NonNullable<Awaited<ReturnType<typeof dataCetakBeritaAcara>>>;
