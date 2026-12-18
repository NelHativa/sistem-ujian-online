// Pembuatan sesi ujian oleh admin (SESI-01, SUS-01..03): validasi isian dan penyusunan data. Dipakai route satu sesi, edit sesi (ubahSesi.ts), dan jadwal massal.
// Hak admin atas sesi diperiksa route sebelum transaksi dibuka; cakupan kelas (`grupIds`) diperiksa di sini.
// Urutan kunci baris: SesiUjian, lalu PesertaSesi, lalu Siswa, masing-masing urut id (sama dengan purgeTahunAjaran.ts dan terapkanKenaikan.ts), supaya tidak saling menunggu.
import type { Prisma } from '@prisma/client';
import { seedAcak } from './acak';
import { PESAN_RINCIAN_DIHAPUS } from './aturanPurge';
import type { prisma } from './db';
import { GalatApi } from './galatApi';
import { idSah } from './idParam';
import { tulisLog, type KonteksReq } from './log';
import { validasiPengawas } from './pengawas';
import type { Pengaturan } from './settings';
import { nilaiCalonSusulan } from './susulan';
import { tokenUnik } from './token';
import { bacaBatasTerlambat, bacaRuang, bilanganUnik, periksaJadwal, periksaSatuGrup, waktuWIB } from './validasiSesi';

export type Tx = Prisma.TransactionClient;
export type PelakuAdmin = { admin: { id: number; nama: string }; grupIds: readonly number[]; ctx: KonteksReq };

/** Pilihan transaksi yang membuat atau mengubah sesi: daftar siswa bisa ratusan baris, dan kunci barisnya bisa harus menunggu kenaikan kelas atau penjadwal. */
export const PILIHAN_TX_SESI = { maxWait: 10_000, timeout: 30_000 } as const;

type IsianUmum = {
  mulai: Date;
  selesai: Date;
  batasTerlambatMenit: number;
  toleransiKumpulMenit: number;
  ruang: string | null;
  /** Belum diperiksa ke database; diperiksa saat sesi dibuat. */
  pengawasIds: number[];
};
export type IsianReguler = IsianUmum & { paketId: number; kelasIds: number[] };
export type IsianSusulan = IsianUmum & { siswaIds: number[] };

/** Nilai bawaan kolom `SesiUjian.toleransiKumpulMenit` di skema. */
const TOLERANSI_KUMPUL_BAWAAN = 3;

/** Isian bersama Reguler dan Susulan, tanpa membaca database. */
function bacaIsianUmum(b: Record<string, unknown>, pengaturan: Pick<Pengaturan, 'batasTerlambatDefault' | 'toleransiEditMenit'>, now: Date): IsianUmum {
  const mulai = waktuWIB(String(b.tanggal), String(b.jamMulai));
  const selesai = waktuWIB(String(b.tanggal), String(b.jamSelesai));
  periksaJadwal(mulai, selesai, now);
  return {
    mulai,
    selesai,
    batasTerlambatMenit: bacaBatasTerlambat(b.batasTerlambat, pengaturan.batasTerlambatDefault),
    // WAKTU-05: selalu lebih panjang dari toleransi edit global, supaya fase "hanya kumpul" tidak hilang.
    toleransiKumpulMenit: Math.max(TOLERANSI_KUMPUL_BAWAAN, pengaturan.toleransiEditMenit + 1),
    ruang: bacaRuang(b.ruang),
    pengawasIds: bilanganUnik(b.pengawasIds),
  };
}

/** Isian satu sesi Reguler dari body permintaan. Melempar GalatApi 400; tidak membaca database. */
export function bacaIsianReguler(b: Record<string, unknown>, pengaturan: Pick<Pengaturan, 'batasTerlambatDefault' | 'toleransiEditMenit'>, now: Date): IsianReguler {
  const umum = bacaIsianUmum(b, pengaturan, now);
  return { ...umum, ...bacaPaketKelas(b) };
}

export function bacaIsianSusulan(b: Record<string, unknown>, pengaturan: Pick<Pengaturan, 'batasTerlambatDefault' | 'toleransiEditMenit'>, now: Date): IsianSusulan {
  const umum = bacaIsianUmum(b, pengaturan, now);
  const siswaIds = bilanganUnik(b.siswaIds);
  if (!siswaIds.length) throw new GalatApi(400, 'Pilih minimal satu siswa.');
  return { ...umum, siswaIds };
}

export function bacaPaketKelas(b: Record<string, unknown>) {
  const paketId = Number(b.paketId);
  if (!idSah(paketId)) throw new GalatApi(400, 'Pilih paket soal.');
  const kelasIds = bilanganUnik(b.kelasIds);
  if (!kelasIds.length) throw new GalatApi(400, 'Pilih minimal satu kelas peserta.');
  return { paketId, kelasIds };
}

/** Aturan paket dan kelas peserta sesi Reguler: semuanya ada, dalam cakupan admin, satu grup, dan tingkatnya sama dengan paket. */
export async function periksaPaketKelas(db: Tx | typeof prisma, isian: Pick<IsianReguler, 'paketId' | 'kelasIds'>, grupIds: readonly number[]) {
  const paket = await db.paketSoal.findUnique({ where: { id: isian.paketId }, include: { mapel: true } });
  if (!paket) throw new GalatApi(400, 'Pilih paket soal.');
  const kelas = await db.kelas.findMany({ where: { id: { in: isian.kelasIds } }, orderBy: { nama: 'asc' } });
  if (kelas.length !== isian.kelasIds.length) throw new GalatApi(400, 'Ada kelas yang tidak ditemukan.');
  if (kelas.some((k) => !grupIds.includes(k.grupId))) throw new GalatApi(403, 'Ada kelas di luar grup Anda.');
  periksaSatuGrup(kelas);
  if (kelas.some((k) => k.tingkat !== paket.tingkat)) throw new GalatApi(400, `Paket ini untuk kelas ${paket.tingkat}. Pilih kelas dengan tingkat yang sama.`);
  return { paket, kelas };
}

/**
 * Siswa AKTIF kelas-kelas ini (P3-01), dikunci FOR SHARE sampai transaksi selesai, supaya kelas yang dicatat di peserta tidak berubah oleh kenaikan kelas
 * yang berjalan bersamaan. Query dijalankan dua kali: yang pertama menunggu kenaikan kelas selesai, dan yang kedua membaca ulang, karena siswa yang baru
 * masuk ke kelas ini selagi menunggu tidak terlihat oleh query pertama.
 */
export async function siswaAktifTerkunci(tx: Tx, kelasIds: readonly number[]) {
  const baca = () =>
    tx.$queryRaw<{ siswaId: number; kelasId: number }[]>`SELECT id AS "siswaId", "kelasId" FROM "Siswa"
      WHERE status = 'AKTIF' AND "kelasId" = ANY(${[...kelasIds]}::int[]) ORDER BY id FOR SHARE`;
  await baca();
  return baca();
}

/** Sesi Reguler tanpa satu siswa aktif pun ditolak. Dipakai juga oleh pratinjau jadwal massal supaya pesannya sama. */
export function periksaAdaPeserta(jumlahSiswaAktif: number) {
  if (!jumlahSiswaAktif) throw new GalatApi(400, 'Kelas yang dipilih tidak punya siswa aktif.');
}

/** Baris peserta baru, dengan seed acak per siswa. Kelas ikut dicatat (P3-05), supaya rekap dan hak guru tidak berubah bila siswanya pindah kelas. */
export const barisPeserta = (p: { siswaId: number; kelasId: number }) => ({ siswaId: p.siswaId, kelasId: p.kelasId, seed: seedAcak() });

/** Membuat satu sesi Reguler. Boleh dipanggil berulang dalam satu transaksi (jadwal massal): tokennya unik juga terhadap sesi yang dibuat lebih dulu di transaksi itu. */
export async function buatSesiReguler(tx: Tx, isian: IsianReguler, pelaku: PelakuAdmin) {
  await periksaPaketKelas(tx, isian, pelaku.grupIds);
  const peserta = await siswaAktifTerkunci(tx, isian.kelasIds);
  periksaAdaPeserta(peserta.length);
  return simpanSesi(tx, isian, { tipe: 'REGULER', paketId: isian.paketId, sesiIndukId: null, kelasIds: isian.kelasIds, peserta }, pelaku);
}

/** `induk`: sesi Reguler hasil `aksesSesiInduk()`. Baris induk dikunci dan statusnya dibaca ulang, karena bisa berubah (dipurge atau dihapus) sejak dimuat. */
export async function buatSesiSusulan(tx: Tx, induk: Parameters<typeof nilaiCalonSusulan>[0] & { paketId: number }, isian: IsianSusulan, pelaku: PelakuAdmin) {
  // Dua admin yang membuat susulan bersamaan juga diserialkan oleh kunci ini, supaya siswa yang sama tidak masuk dua susulan.
  const [terkunci] = await tx.$queryRaw<{ ditutup: boolean; dihapus: boolean }[]>`SELECT "ditutupAt" IS NOT NULL AS ditutup, "rincianDihapusAt" IS NOT NULL AS dihapus
    FROM "SesiUjian" WHERE id = ${induk.id} FOR UPDATE`;
  if (!terkunci) throw new GalatApi(404, 'Sesi tidak ditemukan.');
  if (terkunci.dihapus) throw new GalatApi(409, `${PESAN_RINCIAN_DIHAPUS} Susulan tidak bisa dibuat lagi untuk sesi ini.`);
  if (!terkunci.ditutup) throw new GalatApi(409, 'Sesi reguler belum ditutup. Susulan baru dapat dibuat setelah sesi ditutup.');
  // Status siswa tidak boleh berubah (mis. Lulus lewat kenaikan kelas) selagi diperiksa.
  await tx.$queryRaw`SELECT id FROM "Siswa" WHERE id = ANY(${isian.siswaIds}::int[]) ORDER BY id FOR SHARE`;
  const hasil = await nilaiCalonSusulan(induk, isian.siswaIds, tx);
  const namaDengan = (alasan: string) => hasil.filter((h) => h.alasan === alasan).map((h) => h.nama).join(', ');
  if (namaDengan('BUKAN_PESERTA')) throw new GalatApi(400, `Bukan peserta sesi ini: ${namaDengan('BUKAN_PESERTA')}.`);
  if (namaDengan('NONAKTIF')) throw new GalatApi(400, `Tidak lagi berstatus aktif, tidak dapat ikut susulan: ${namaDengan('NONAKTIF')}.`);
  // SUS-03: siswa yang sudah mengumpulkan (di sesi ini atau susulannya, atau sesi setara di periode yang sama) tidak boleh ikut susulan.
  if (namaDengan('SUDAH_KUMPUL')) throw new GalatApi(409, `Sudah mengumpulkan, tidak dapat ikut susulan: ${namaDengan('SUDAH_KUMPUL')}.`);
  if (namaDengan('BELUM_TIDAK_HADIR')) throw new GalatApi(409, `Bukan berstatus Tidak hadir pada sesi terakhirnya (mungkin sudah dijadwalkan susulan lain): ${namaDengan('BELUM_TIDAK_HADIR')}.`);
  const peserta = hasil.map((h) => ({ siswaId: h.siswaId, kelasId: h.kelasId! }));
  const kelasIds = [...new Set(peserta.map((p) => p.kelasId))];
  const kelas = await tx.kelas.findMany({ where: { id: { in: kelasIds } }, select: { grupId: true } });
  periksaSatuGrup(kelas);
  if (kelas.some((k) => !pelaku.grupIds.includes(k.grupId))) throw new GalatApi(403, 'Ada siswa dari kelas di luar grup Anda.');
  return simpanSesi(tx, isian, { tipe: 'SUSULAN', paketId: induk.paketId, sesiIndukId: induk.id, kelasIds, peserta }, pelaku);
}

type IsiSesi = { tipe: 'REGULER' | 'SUSULAN'; paketId: number; sesiIndukId: number | null; kelasIds: number[]; peserta: { siswaId: number; kelasId: number }[] };

async function simpanSesi(tx: Tx, umum: IsianUmum, isi: IsiSesi, pelaku: PelakuAdmin) {
  const pengawasIds = await validasiPengawas(umum.pengawasIds, tx);
  const sesi = await tx.sesiUjian.create({
    data: {
      paketId: isi.paketId,
      tipe: isi.tipe,
      sesiIndukId: isi.sesiIndukId,
      mulai: umum.mulai,
      selesai: umum.selesai,
      batasTerlambatMenit: umum.batasTerlambatMenit,
      toleransiKumpulMenit: umum.toleransiKumpulMenit,
      ruang: umum.ruang,
      token: await tokenUnik(umum.mulai, umum.selesai, undefined, tx),
      kelas: { create: isi.kelasIds.map((kelasId) => ({ kelasId })) },
      peserta: { create: isi.peserta.map(barisPeserta) },
      pengawas: { create: pengawasIds.map((guruId) => ({ guruId })) },
    },
  });
  const data = { admin: pelaku.admin.nama, tipe: isi.tipe, peserta: isi.peserta.length, pengawas: pengawasIds.length };
  await tulisLog(tx, { kode: 'SESI_DIBUAT', aktorTipe: 'ADMIN', aktorId: pelaku.admin.id, sesiId: sesi.id, data, ctx: pelaku.ctx });
  return sesi;
}
