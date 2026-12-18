// Pembersihan data (P3-08; keputusan pemilik proyek 17 Des 2026): retensi log siswa oleh penjadwal, pembersihan oleh admin di halaman jadwal sesi
// (massal atau per sesi), dan pembuangan catatan login lama. Aturannya di retensi.ts; file di disk hanya disentuh lewat penyimpanan.ts.
//
// Setiap penghapusan memeriksa ulang syaratnya tepat sebelum menghapus (di dalam transaksi dengan baris yang dikunci, atau di WHERE pernyataannya),
// dan hitungan tidak pernah menghapus apa pun. Fungsi global menerima pembatas (folder, daftar id) dan `now`: aplikasi memanggilnya tanpa pembatas,
// test selalu dengan pembatas, supaya data dan file milik orang lain di database bersama tidak tersapu.
//
// Urutan kunci, sama dengan purge tahun ajaran, pembuatan susulan, dan route kunci nilai: baris SesiUjian keluarga sesi (FOR SHARE, urut id; induk selalu
// id terkecil) → SesiKelas induk (retensi log: FOR UPDATE satu kelas; foto: FOR SHARE urut kelasId) → PesertaSesi (UPDATE ringkasan Pantau) →
// LogAktivitas/LampiranHitungan (DELETE).
import { Prisma } from '@prisma/client';
import { prisma } from './db';
import { GalatApi } from './galatApi';
import { idInduk } from './kunciNilai';
import { tulisLog, type ArgumenLog, type KonteksReq } from './log';
import {
  daftarFileLampiran,
  daftarFolderLampiran,
  daftarGambarUnggahan,
  FOLDER_DASAR,
  hapusFolderLampiranKosong,
  hapusGambarUnggahan,
  hapusLampiran,
  type BerkasDisk,
} from './penyimpanan';
import {
  KODE_RIWAYAT_NILAI,
  UMUR_PERCOBAAN_LOGIN_MS,
  alasanTolakFoto,
  alasanTolakLog,
  alasanTolakSesiLog,
  batasKunciLog,
  berkasYatimBolehDihapus,
  batasSesiLoginLama,
  gambarBolehDihapus,
  type AksiSesi,
  type JenisPembersihan,
} from './retensi';
import { hapusSesi } from './ubahSesi';

type Tx = Prisma.TransactionClient;

/** Pelaku pembersihan: admin (aksi di halaman jadwal) atau penjadwal. */
export type PelakuBersih = { aktorTipe: 'ADMIN'; admin: { id: number; nama: string }; ctx: KonteksReq } | { aktorTipe: 'SISTEM' };

function argLog(pelaku: PelakuBersih, jenis: JenisPembersihan, data: Prisma.InputJsonObject, sesiId: number | null = null): ArgumenLog {
  const aktor = pelaku.aktorTipe === 'ADMIN' ? { aktorTipe: 'ADMIN' as const, aktorId: pelaku.admin.id, ctx: pelaku.ctx } : { aktorTipe: 'SISTEM' as const };
  return { kode: 'PEMBERSIHAN_DATA', ...aktor, sesiId, data: { jenis, ...data } };
}

/** Log ringkasan aksi massal, di luar transaksi (penghapusannya sudah selesai). */
async function catatRingkasan(pelaku: PelakuBersih, jenis: JenisPembersihan, data: Prisma.InputJsonObject) {
  await prisma.$transaction((tx) => tulisLog(tx, argLog(pelaku, jenis, data)));
}

// ---------------------------------------------------------------------------------------------------------------
// Retensi log siswa: 7 hari setelah nilai kelas dikunci (penjadwal, dan aksi "Hapus log" per sesi).
// ---------------------------------------------------------------------------------------------------------------

/** Log dihapus per potongan, masing-masing satu transaksi pendek, supaya kelas dengan banyak log tidak menahan kunci lama. */
const POTONGAN_LOG = 5_000;

type HasilPotongan = { alasan: string } | { alasan: null; jumlah: number };

/**
 * Satu potongan log siswa satu kelas di keluarga sesi `indukId` (atau hanya di `sesiIds`). Baris sesi keluarganya dikunci FOR SHARE (menahan pembuatan
 * susulan, penutupan, dan purge), lalu baris SesiKelas induk FOR UPDATE, dan syaratnya diperiksa ulang: nilai dikunci sedikitnya 7 hari lalu, dan hanya
 * sesi yang sudah ditutup sebelum (atau tepat saat) kunci itu, dengan log yang dicatat sampai jam kunci. Susulan yang dibuat, berjalan, atau ditutup setelah
 * kunci tidak disentuh dan tidak diberi penanda. Ringkasan aktivitas Pantau peserta ikut dikosongkan bila berasal dari sebelum kunci, kecuali yang berasal
 * dari riwayat nilai (lognya tidak dihapus). Setiap sesi yang lognya terhapus mendapat log PEMBERSIHAN_DATA (jenis LOG_SISWA, kelasId, jumlah), yang
 * juga menjadi penanda "log rinci sudah dihapus" di lini masa dan Excel.
 */
async function hapusPotonganLog(indukId: number, kelasId: number, sesiIds: readonly number[] | null, now: Date, pelaku: PelakuBersih): Promise<HasilPotongan> {
  return prisma.$transaction(
    async (tx) => {
      const keluarga = await tx.$queryRaw<{ id: number; ditutupAt: Date | null }[]>`SELECT id, "ditutupAt" FROM "SesiUjian"
        WHERE id = ${indukId} OR "sesiIndukId" = ${indukId} ORDER BY id FOR SHARE`;
      const [sk] = await tx.$queryRaw<{ nilaiDikunciAt: Date | null }[]>`SELECT "nilaiDikunciAt" FROM "SesiKelas"
        WHERE "sesiId" = ${indukId} AND "kelasId" = ${kelasId} FOR UPDATE`;
      if (!sk) return { alasan: 'kelas tidak lagi ada di sesi ini' };
      const alasanKunci = alasanTolakLog(sk.nilaiDikunciAt, now);
      if (alasanKunci) return { alasan: alasanKunci };
      const kunci = sk.nilaiDikunciAt!;
      const sasaran = sesiIds ? keluarga.filter((s) => sesiIds.includes(s.id)) : keluarga;
      const ikut = sasaran.filter((s) => alasanTolakSesiLog(s.ditutupAt, kunci) === null).map((s) => s.id);
      if (!ikut.length) {
        if (!sesiIds) return { alasan: null, jumlah: 0 };
        return { alasan: sasaran.length ? alasanTolakSesiLog(sasaran[0].ditutupAt, kunci)! : 'sesi tidak ditemukan' };
      }
      const peserta = Prisma.sql`SELECT id FROM "PesertaSesi" WHERE "kelasId" = ${kelasId} AND "sesiId" = ANY(${ikut}::int[])`;
      const kecuali = [...KODE_RIWAYAT_NILAI];
      await tx.$executeRaw`UPDATE "PesertaSesi" SET "aktivitasKode" = NULL, "aktivitasWaktu" = NULL
        WHERE id IN (${peserta}) AND "aktivitasKode" IS NOT NULL AND "aktivitasKode" <> ALL(${kecuali}::text[]) AND "aktivitasWaktu" <= ${kunci}`;
      const terhapus = await tx.$queryRaw<{ sesiId: number }[]>`DELETE FROM "LogAktivitas" l USING "PesertaSesi" p
        WHERE l."pesertaId" = p.id AND l.id IN (
          SELECT l2.id FROM "LogAktivitas" l2 WHERE l2."pesertaId" IN (${peserta}) AND l2.kode <> ALL(${kecuali}::text[]) AND l2.waktu <= ${kunci}
          ORDER BY l2.id LIMIT ${POTONGAN_LOG}
        ) RETURNING p."sesiId"`;
      const perSesi = new Map<number, number>();
      for (const { sesiId } of terhapus) perSesi.set(sesiId, (perSesi.get(sesiId) ?? 0) + 1);
      await tulisLog(tx, [...perSesi].sort((a, b) => a[0] - b[0]).map(([sesiId, jumlah]) => argLog(pelaku, 'LOG_SISWA', { kelasId, jumlah }, sesiId)));
      return { alasan: null, jumlah: terhapus.length };
    },
    { maxWait: 10_000, timeout: 60_000 },
  );
}

/** Semua log siswa satu kelas, potongan demi potongan. `alasan` berisi penghalangnya bila syaratnya tidak (lagi) terpenuhi. */
async function hapusLogKelas(indukId: number, kelasId: number, sesiIds: readonly number[] | null, now: Date, pelaku: PelakuBersih) {
  let jumlah = 0;
  for (;;) {
    const r = await hapusPotonganLog(indukId, kelasId, sesiIds, now, pelaku);
    if (r.alasan !== null) return { jumlah, alasan: r.alasan };
    jumlah += r.jumlah;
    if (r.jumlah < POTONGAN_LOG) return { jumlah, alasan: null };
  }
}

export type HasilRetensi = { kelas: number; log: number; gagal: number };

/**
 * Retensi log oleh penjadwal: kelas (di sesi induk) yang nilainya dikunci sedikitnya 7 hari lalu dan masih punya log siswa yang boleh dihapus (sesi
 * ditutup sebelum kunci, log dicatat sebelum kunci; syarat yang sama diperiksa ulang di hapusPotonganLog()).
 * Paling banyak `maksKelas` kelas atau `anggaranMs` per panggilan (sisanya pada putaran berikutnya). Satu kelas yang gagal tidak menghentikan
 * yang lain. `indukIds` membatasi ke sesi induk tertentu (dipakai test).
 */
export async function retensiLog(o: { now: Date; indukIds?: readonly number[]; maksKelas?: number; anggaranMs?: number }): Promise<HasilRetensi> {
  const sampai = performance.now() + (o.anggaranMs ?? 20_000);
  const cakupan = o.indukIds ? Prisma.sql`AND sk."sesiId" = ANY(${[...o.indukIds]}::int[])` : Prisma.empty;
  const kandidat = await prisma.$queryRaw<{ sesiId: number; kelasId: number }[]>`SELECT sk."sesiId", sk."kelasId" FROM "SesiKelas" sk
    JOIN "SesiUjian" s ON s.id = sk."sesiId"
    WHERE s."sesiIndukId" IS NULL AND sk."nilaiDikunciAt" <= ${batasKunciLog(o.now)} ${cakupan}
      AND EXISTS (
        SELECT 1 FROM "PesertaSesi" p JOIN "SesiUjian" s2 ON s2.id = p."sesiId" JOIN "LogAktivitas" l ON l."pesertaId" = p.id
        WHERE p."kelasId" = sk."kelasId" AND (s2.id = sk."sesiId" OR s2."sesiIndukId" = sk."sesiId") AND s2."ditutupAt" <= sk."nilaiDikunciAt"
          AND l.waktu <= sk."nilaiDikunciAt" AND l.kode <> ALL(${[...KODE_RIWAYAT_NILAI]}::text[])
      )
    ORDER BY sk."nilaiDikunciAt", sk."sesiId", sk."kelasId" LIMIT ${o.maksKelas ?? 200}`;
  const hasil: HasilRetensi = { kelas: 0, log: 0, gagal: 0 };
  for (const k of kandidat) {
    try {
      const r = await hapusLogKelas(k.sesiId, k.kelasId, null, o.now, { aktorTipe: 'SISTEM' });
      if (r.jumlah > 0) hasil.kelas++;
      hasil.log += r.jumlah;
    } catch (e) {
      hasil.gagal++;
      console.error(`[retensi] log kelas ${k.kelasId} sesi ${k.sesiId} gagal dihapus`, e);
    }
    if (performance.now() >= sampai) break;
  }
  return hasil;
}

/** PercobaanLogin lebih dari 1 hari dan Captcha kedaluwarsa (penjadwal). `kunci`/`captchaIds` membatasi ke baris tertentu (dipakai test). */
export async function buangCatatanLogin(o: { now: Date; kunci?: readonly string[]; captchaIds?: readonly string[] }) {
  const [percobaan, captcha] = await Promise.all([
    prisma.percobaanLogin.deleteMany({ where: { waktu: { lt: new Date(o.now.getTime() - UMUR_PERCOBAAN_LOGIN_MS) }, ...(o.kunci && { kunci: { in: [...o.kunci] } }) } }),
    prisma.captcha.deleteMany({ where: { expiresAt: { lt: o.now }, ...(o.captchaIds && { id: { in: [...o.captchaIds] } }) } }),
  ]);
  return { percobaan: percobaan.count, captcha: captcha.count };
}

// ---------------------------------------------------------------------------------------------------------------
// Gambar soal tak terpakai, sesi login lama, foto hitungan.
// ---------------------------------------------------------------------------------------------------------------

/**
 * Nama dari `nama` yang dirujuk `Soal.gambar` mana pun (paket Draf, Final, atau salinan). Kolom yang tersimpan sebagai string jsonb (bug lama
 * `JSON.stringify`, lihat CLAUDE.md) juga diperiksa, dengan pencarian teks, supaya gambarnya tidak terhapus.
 */
async function gambarDirujuk(db: Tx | typeof prisma, nama: readonly string[]): Promise<Set<string>> {
  if (!nama.length) return new Set();
  const baris = await db.$queryRaw<{ nama: string }[]>`SELECT n.nama FROM unnest(${[...nama]}::text[]) AS n(nama)
    WHERE EXISTS (SELECT 1 FROM "Soal" s WHERE s.gambar @> jsonb_build_array(n.nama)
      OR (jsonb_typeof(s.gambar) = 'string' AND strpos(s.gambar #>> '{}', n.nama) > 0))`;
  return new Set(baris.map((b) => b.nama));
}

async function calonGambar(now: Date, dasar: string) {
  const lama = (await daftarGambarUnggahan(dasar)).filter((b) => gambarBolehDihapus(b.diubah, now));
  const dirujuk = await gambarDirujuk(prisma, lama.map((b) => b.nama));
  return lama.filter((b) => !dirujuk.has(b.nama));
}

/** `yatim`: sesinya sudah tidak ada atau rinciannya sudah dipurge; file sisanya hanya dibersihkan bila umurnya lebih dari 14 hari. */
type StatusFoto = { sesiId: number; alasan: string | null; yatim: boolean };

/**
 * Apakah foto hitungan sesi-sesi ini boleh dihapus: semua kelas di sesi induknya sudah dikunci nilainya, semua sesi dalam keluarganya sudah ditutup, dan
 * sudah 14 hari sejak yang paling akhir dari keduanya (alasanTolakFoto). Sesi yang sudah tidak ada atau rinciannya sudah dipurge selalu boleh (sisa file
 * di disk), dengan syarat umur file.
 */
async function statusFoto(db: Tx | typeof prisma, sesiIds: readonly number[], now: Date): Promise<StatusFoto[]> {
  const sesi = await db.sesiUjian.findMany({ where: { id: { in: [...sesiIds] } }, select: { id: true, sesiIndukId: true, rincianDihapusAt: true } });
  const indukIds = [...new Set(sesi.map(idInduk))];
  const [kelas, keluarga] = await Promise.all([
    db.sesiKelas.findMany({ where: { sesiId: { in: indukIds } }, select: { sesiId: true, nilaiDikunciAt: true } }),
    db.sesiUjian.findMany({ where: { OR: [{ id: { in: indukIds } }, { sesiIndukId: { in: indukIds } }] }, select: { id: true, sesiIndukId: true, ditutupAt: true } }),
  ]);
  const perId = new Map(sesi.map((s) => [s.id, s]));
  return sesiIds.map((sesiId) => {
    const s = perId.get(sesiId);
    if (!s || s.rincianDihapusAt) return { sesiId, alasan: null, yatim: true };
    const induk = idInduk(s);
    const kunci = kelas.filter((k) => k.sesiId === induk).map((k) => k.nilaiDikunciAt);
    const ditutup = keluarga.filter((x) => idInduk(x) === induk).map((x) => x.ditutupAt);
    return { sesiId, alasan: alasanTolakFoto(kunci, ditutup, now), yatim: false };
  });
}

/** File lampiran satu sesi yang boleh dihapus: semuanya untuk sesi yang ada, hanya yang umurnya lebih dari 14 hari untuk sesi yatim. */
async function fileFotoSiap(s: { sesiId: number; yatim: boolean }, dasar: string, now: Date) {
  const file = await daftarFileLampiran(s.sesiId, dasar);
  return s.yatim ? file.filter((f) => berkasYatimBolehDihapus(f.diubah, now)) : file;
}

/** Sesi yang punya foto hitungan di database atau folder lampiran di disk, dibatasi `sesiIds` bila diberikan. */
async function sesiBerfoto(dasar: string, sesiIds?: readonly number[]) {
  const [folder, baris] = await Promise.all([
    daftarFolderLampiran(dasar),
    prisma.$queryRaw<{ sesiId: number }[]>`SELECT DISTINCT p."sesiId" FROM "LampiranHitungan" l JOIN "PesertaSesi" p ON p.id = l."pesertaId"`,
  ]);
  const semua = [...new Set([...folder, ...baris.map((b) => b.sesiId)])].sort((a, b) => a - b);
  return sesiIds ? semua.filter((id) => sesiIds.includes(id)) : semua;
}

export type Ukuran = { jumlah: number; ukuran: number };
/** `foto.yatim`: bagian dari `foto` yang berasal dari folder sesi yang sudah tidak ada atau sudah dipurge (sudah termasuk di `foto.jumlah`/`ukuran`). */
export type HitunganPembersihan = { gambar: Ukuran; sesiLogin: { jumlah: number }; foto: Ukuran & { sesi: number; yatim: Ukuran } };
export type CakupanPembersihan = { now: Date; dasar?: string; sesiIds?: readonly number[]; sesiLoginIds?: readonly string[] };

const whereSesiLoginLama = (now: Date, ids?: readonly string[]): Prisma.SesiLoginWhereInput => ({
  lastSeen: { lt: batasSesiLoginLama(now) },
  ...(ids && { id: { in: [...ids] } }),
});

/** Hitungan untuk kartu "Pembersihan data". Hanya membaca. */
export async function hitungPembersihan(o: CakupanPembersihan): Promise<HitunganPembersihan> {
  const dasar = o.dasar ?? FOLDER_DASAR;
  const [gambar, sesiLogin, sesi] = await Promise.all([
    calonGambar(o.now, dasar),
    prisma.sesiLogin.count({ where: whereSesiLoginLama(o.now, o.sesiLoginIds) }),
    sesiBerfoto(dasar, o.sesiIds),
  ]);
  const foto = { jumlah: 0, ukuran: 0, sesi: 0, yatim: { jumlah: 0, ukuran: 0 } };
  for (const s of (await statusFoto(prisma, sesi, o.now)).filter((x) => x.alasan === null)) {
    const file = await fileFotoSiap(s, dasar, o.now);
    // Folder sesi yatim yang file-nya masih baru belum dihitung sama sekali.
    if (s.yatim && !file.length) continue;
    foto.sesi++;
    for (const f of file) {
      foto.jumlah++;
      foto.ukuran += f.ukuran;
      if (s.yatim) {
        foto.yatim.jumlah++;
        foto.yatim.ukuran += f.ukuran;
      }
    }
  }
  return {
    gambar: { jumlah: gambar.length, ukuran: gambar.reduce((n, b) => n + b.ukuran, 0) },
    sesiLogin: { jumlah: sesiLogin },
    foto,
  };
}

export type HasilMassal = Ukuran & { gagal: number };

/** Gambar unggahan > 14 hari yang tidak dirujuk soal mana pun. Rujukan dan umur file diperiksa ulang tepat sebelum setiap file dihapus. */
export async function bersihkanGambar(o: { now: Date; pelaku: PelakuBersih; dasar?: string }): Promise<HasilMassal> {
  const dasar = o.dasar ?? FOLDER_DASAR;
  const hasil: HasilMassal = { jumlah: 0, ukuran: 0, gagal: 0 };
  for (const b of await calonGambar(o.now, dasar)) {
    try {
      if ((await gambarDirujuk(prisma, [b.nama])).size) continue;
      const ukuran = await hapusGambarUnggahan(b.nama, dasar, (info) => gambarBolehDihapus(info.diubah, o.now));
      if (ukuran > 0) {
        hasil.jumlah++;
        hasil.ukuran += ukuran;
      }
    } catch (e) {
      hasil.gagal++;
      console.error(`[pembersihan] gambar ${b.nama} gagal dihapus`, e);
    }
  }
  await catatRingkasan(o.pelaku, 'GAMBAR_SOAL', { jumlah: hasil.jumlah, ukuran: hasil.ukuran, gagal: hasil.gagal });
  return hasil;
}

/** Sesi login yang tidak aktif lebih dari 14 hari. Syaratnya ada di WHERE pernyataan hapusnya sendiri. */
export async function bersihkanSesiLogin(o: { now: Date; pelaku: PelakuBersih; ids?: readonly string[] }): Promise<{ jumlah: number }> {
  const { count } = await prisma.sesiLogin.deleteMany({ where: whereSesiLoginLama(o.now, o.ids) });
  await catatRingkasan(o.pelaku, 'SESI_LOGIN', { jumlah: count });
  return { jumlah: count };
}

type HasilFotoSesi = { alasan: string } | { alasan: null; jumlah: number; ukuran: number; gagal: number; yatim: boolean };

/**
 * Foto hitungan satu sesi. Di dalam transaksi, baris sesi induk dan sesi itu dikunci (FOR SHARE, menahan pembuatan susulan dan purge), lalu kunci
 * nilai kelas induk (FOR SHARE, menahan buka kunci) dan status keluarganya diperiksa ulang. Baris LampiranHitungan dihapus di transaksi itu, bersama
 * log penandanya; file di disk dihapus sesudahnya, termasuk sisa file di folder sesi yang tidak punya baris lagi. Untuk sesi yatim, umur setiap file
 * diperiksa ulang tepat sebelum dihapus.
 */
async function hapusFotoSesi(sesiId: number, now: Date, pelaku: PelakuBersih, dasar: string): Promise<HasilFotoSesi> {
  const status = await prisma.$transaction(
    async (tx): Promise<{ alasan: string | null; yatim: boolean }> => {
      const awal = await tx.sesiUjian.findUnique({ where: { id: sesiId }, select: { id: true, sesiIndukId: true } });
      if (!awal) return { alasan: null, yatim: true };
      const ids = [...new Set([idInduk(awal), sesiId])];
      await tx.$queryRaw`SELECT id FROM "SesiUjian" WHERE id = ANY(${ids}::int[]) ORDER BY id FOR SHARE`;
      await tx.$queryRaw`SELECT "kelasId" FROM "SesiKelas" WHERE "sesiId" = ${idInduk(awal)} ORDER BY "kelasId" FOR SHARE`;
      const [st] = await statusFoto(tx, [sesiId], now);
      if (st.alasan) return st;
      const baris = await tx.$queryRaw<{ namaFile: string }[]>`DELETE FROM "LampiranHitungan" l USING "PesertaSesi" p
        WHERE l."pesertaId" = p.id AND p."sesiId" = ${sesiId} RETURNING l."namaFile"`;
      if (baris.length) await tulisLog(tx, argLog(pelaku, 'FOTO_HITUNGAN', { jumlah: baris.length }, sesiId));
      return st;
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
  if (status.alasan) return { alasan: status.alasan };
  const syarat = status.yatim ? (info: BerkasDisk) => berkasYatimBolehDihapus(info.diubah, now) : undefined;
  const hasil = { alasan: null, jumlah: 0, ukuran: 0, gagal: 0, yatim: status.yatim };
  for (const f of await fileFotoSiap({ sesiId, yatim: status.yatim }, dasar, now)) {
    try {
      const ukuran = await hapusLampiran(sesiId, f.nama, dasar, syarat);
      if (ukuran > 0) {
        hasil.jumlah++;
        hasil.ukuran += ukuran;
      }
    } catch (e) {
      hasil.gagal++;
      console.error(`[pembersihan] lampiran ${sesiId}/${f.nama} gagal dihapus`, e);
    }
  }
  await hapusFolderLampiranKosong(sesiId, dasar);
  return hasil;
}

/** Semua foto hitungan yang sudah boleh dihapus (aksi massal). `sesiIds` membatasi ke sesi tertentu (dipakai test). */
export async function bersihkanFoto(o: { now: Date; pelaku: PelakuBersih; dasar?: string; sesiIds?: readonly number[] }): Promise<HasilMassal & { sesi: number }> {
  const dasar = o.dasar ?? FOLDER_DASAR;
  const siap = (await statusFoto(prisma, await sesiBerfoto(dasar, o.sesiIds), o.now)).filter((s) => s.alasan === null);
  const hasil = { jumlah: 0, ukuran: 0, gagal: 0, sesi: 0 };
  for (const { sesiId } of siap) {
    try {
      const r = await hapusFotoSesi(sesiId, o.now, o.pelaku, dasar);
      // Folder sesi yatim yang file-nya masih baru tidak dihitung sebagai sesi yang dibersihkan.
      if (r.alasan !== null || (r.yatim && r.jumlah === 0 && r.gagal === 0)) continue;
      hasil.sesi++;
      hasil.jumlah += r.jumlah;
      hasil.ukuran += r.ukuran;
      hasil.gagal += r.gagal;
    } catch (e) {
      hasil.gagal++;
      console.error(`[pembersihan] foto hitungan sesi ${sesiId} gagal dihapus`, e);
    }
  }
  await catatRingkasan(o.pelaku, 'FOTO_HITUNGAN', { jumlah: hasil.jumlah, ukuran: hasil.ukuran, sesi: hasil.sesi, gagal: hasil.gagal });
  return hasil;
}

// ---------------------------------------------------------------------------------------------------------------
// Aksi per sesi dari daftar jadwal (Admin Utama atau Admin Grup untuk sesi dalam cakupannya).
// ---------------------------------------------------------------------------------------------------------------

export type HasilSesi = { sesiId: number; judul: string; dihapus: boolean; jumlah?: number; ukuran?: number; keterangan?: string };

export const MAKS_SESI_PER_AKSI = 100;

/**
 * Log siswa satu sesi, per kelas induknya yang juga ada di sesi ini: kelas yang belum 7 hari sejak dikunci, atau sesi yang belum ditutup atau ditutup
 * setelah kunci, dilewati dengan alasannya.
 */
async function hapusLogSesi(sesi: { id: number; sesiIndukId: number | null; kelas: { kelasId: number }[] }, now: Date, pelaku: PelakuBersih) {
  const induk = idInduk(sesi);
  const milikSesi = sesi.kelas.map((k) => k.kelasId);
  const kelas = await prisma.sesiKelas.findMany({
    where: { sesiId: induk, kelasId: { in: milikSesi } },
    select: { kelasId: true, kelas: { select: { nama: true } } },
    orderBy: { kelasId: 'asc' },
  });
  let jumlah = 0;
  let diproses = 0;
  const dilewati: string[] = [];
  for (const k of kelas) {
    const r = await hapusLogKelas(induk, k.kelasId, [sesi.id], now, pelaku);
    jumlah += r.jumlah;
    if (r.alasan !== null && r.jumlah === 0) {
      dilewati.push(`${k.kelas.nama}: ${r.alasan}`);
      continue;
    }
    diproses++;
  }
  if (!kelas.length) dilewati.push('sesi tidak punya kelas');
  return { diproses, jumlah, dilewati };
}

/** Satu pesan untuk sesi yang tidak ada dan sesi di luar cakupan, supaya admin grup tidak bisa menebak ada atau tidaknya sesi grup lain. */
export const PESAN_SESI_TIDAK_TERJANGKAU = 'Sesi tidak ditemukan atau di luar grup Anda';

/**
 * Menjalankan satu aksi untuk setiap sesi terpilih. Sesi yang tidak ada atau di luar cakupan dilewati dengan judul `Sesi #<id>` dan pesan yang sama.
 * Cakupan penuh, sama dengan hapusSesi(): Admin Grup ditolak bila ada kelas sesi (sesi lama lintas grup) di luar grupnya; Admin Utama selalu boleh.
 * Sesi yang tidak memenuhi syarat dilewati dengan alasannya; satu sesi yang gagal tidak menghentikan yang lain. Hapus sesi memakai hapusSesi() apa adanya
 * (syarat: belum ada siswa yang masuk).
 */
export async function aksiPerSesi(
  aksi: AksiSesi,
  sesiIds: readonly number[],
  o: { now: Date; admin: { id: number; nama: string }; grupIds: readonly number[]; ctx: KonteksReq; dasar?: string; utama?: boolean },
): Promise<HasilSesi[]> {
  const pelaku: PelakuBersih = { aktorTipe: 'ADMIN', admin: o.admin, ctx: o.ctx };
  const sesi = await prisma.sesiUjian.findMany({
    where: { id: { in: [...sesiIds] } },
    select: { id: true, sesiIndukId: true, paket: { select: { mapel: { select: { nama: true } } } }, kelas: { select: { kelasId: true, kelas: { select: { nama: true, grupId: true } } } } },
  });
  const perId = new Map(sesi.map((s) => [s.id, s]));
  const dalamCakupan = (s: (typeof sesi)[number]) => o.utama || (s.kelas.length > 0 && s.kelas.every((k) => o.grupIds.includes(k.kelas.grupId)));
  const hasil: HasilSesi[] = [];
  for (const sesiId of sesiIds) {
    const s = perId.get(sesiId);
    if (!s || !dalamCakupan(s)) {
      hasil.push({ sesiId, judul: `Sesi #${sesiId}`, dihapus: false, keterangan: PESAN_SESI_TIDAK_TERJANGKAU });
      continue;
    }
    const judul = `${s.paket.mapel.nama} · ${s.kelas.map((k) => k.kelas.nama).join(', ')}`;
    try {
      if (aksi === 'HAPUS_SESI') {
        await hapusSesi(sesiId, { admin: o.admin, grupIds: o.grupIds, ctx: o.ctx });
        hasil.push({ sesiId, judul, dihapus: true });
      } else if (aksi === 'FOTO_HITUNGAN') {
        const r = await hapusFotoSesi(sesiId, o.now, pelaku, o.dasar ?? FOLDER_DASAR);
        if (r.alasan !== null) hasil.push({ sesiId, judul, dihapus: false, keterangan: r.alasan });
        else hasil.push({ sesiId, judul, dihapus: true, jumlah: r.jumlah, ukuran: r.ukuran, ...(r.gagal && { keterangan: `${r.gagal} file gagal dihapus dari disk` }) });
      } else {
        const r = await hapusLogSesi(s, o.now, pelaku);
        const keterangan = r.dilewati.length ? `dilewati: ${r.dilewati.join('; ')}` : undefined;
        hasil.push({ sesiId, judul, dihapus: r.diproses > 0, ...(r.diproses > 0 && { jumlah: r.jumlah }), keterangan });
      }
    } catch (e) {
      if (!(e instanceof GalatApi)) console.error(`[pembersihan] aksi ${aksi} sesi ${sesiId} gagal`, e);
      hasil.push({ sesiId, judul, dihapus: false, keterangan: e instanceof GalatApi ? e.pesan : 'gagal diproses; lihat log server' });
    }
  }
  return hasil;
}
