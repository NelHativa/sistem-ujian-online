// Mengubah dan menghapus sesi ujian oleh admin (Raka #10, #11, #12). Hak admin atas sesi diperiksa route lewat aksesSesiAdmin() sebelum fungsi ini dipanggil.
// Setiap fungsi mengunci baris SesiUjian (FOR UPDATE) lalu membaca ulang sesinya, kunci yang sama dengan tutupSesi(), jadi keputusan tidak pernah memakai
// jam atau status yang sudah basi. Urutan kunci lengkapnya ada di sesiAdmin.ts.
import type { Prisma } from '@prisma/client';
import { PESAN_RINCIAN_DIHAPUS } from './aturanPurge';
import { prisma } from './db';
import { isoTanggalWIB, jam } from './format';
import { GalatApi } from './galatApi';
import { tulisLog } from './log';
import { validasiPengawas } from './pengawas';
import { hapusLampiran } from './penyimpanan';
import { MENIT_MS } from './satuanWaktu';
import { PILIHAN_TX_SESI, bacaPaketKelas, barisPeserta, periksaPaketKelas, siswaAktifTerkunci, type PelakuAdmin, type Tx } from './sesiAdmin';
import { getPengaturan } from './settings';
import { tokenDipakaiSesiLain, tokenUnik } from './token';
import { bacaBatasTerlambat, bacaRuang, periksaJadwal, waktuWIB } from './validasiSesi';
import { bukaMasuk } from './waktu';


const includeSesi = {
  paket: { include: { mapel: true } },
  kelas: { include: { kelas: true } },
  pengawas: { select: { guruId: true } },
  beritaAcara: { select: { status: true } },
} as const;
type SesiTerkunci = Prisma.SesiUjianGetPayload<{ include: typeof includeSesi }>;

async function kunciSesi(tx: Tx, sesiId: number): Promise<SesiTerkunci> {
  await tx.$queryRaw`SELECT id FROM "SesiUjian" WHERE id = ${sesiId} FOR UPDATE`;
  const sesi = await tx.sesiUjian.findUnique({ where: { id: sesiId }, include: includeSesi });
  if (!sesi) throw new GalatApi(404, 'Sesi tidak ditemukan.');
  return sesi;
}

/**
 * Apakah sudah ada siswa yang memasukkan token di ruang tunggu atau membuka soal. Semua baris peserta dikunci sampai transaksi selesai: siswa yang sedang
 * masuk ditunggu dulu, dan siswa yang datang sesudahnya menunggu perubahan atau penghapusan ini.
 */
async function adaSiswaMasuk(tx: Tx, sesiId: number) {
  const peserta = await tx.$queryRaw<{ masuk: boolean }[]>`SELECT "jamMasuk" IS NOT NULL OR "masukRuangTungguAt" IS NOT NULL AS masuk
    FROM "PesertaSesi" WHERE "sesiId" = ${sesiId} ORDER BY id FOR UPDATE`;
  return peserta.some((p) => p.masuk);
}

/** Sesi lama bisa lintas grup. Perubahan yang menyentuh peserta semua kelas hanya boleh oleh admin yang mencakup semua kelasnya. */
function periksaCakupanPenuh(sesi: SesiTerkunci, grupIds: readonly number[]) {
  if (sesi.kelas.some((k) => !grupIds.includes(k.kelas.grupId))) throw new GalatApi(403, 'Sesi ini juga mencakup kelas di luar grup Anda.');
}

const samaIsinya = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((x) => b.includes(x));
const beritaAcaraFinal = (sesi: SesiTerkunci) => sesi.beritaAcara?.status === 'FINAL';

type Catatan = { kode: string; data: Prisma.InputJsonObject };
type NilaiLog = Record<string, Prisma.InputJsonValue | null>;
/** `lama`/`baru`: paket, kelas, batas terlambat, dan ruang, dicatat bersama sebagai satu log SESI_DIUBAH. */
/** `capRuangTungguDihapus`: jam mulai berubah, jadi cap ruang tunggu dari jadwal lama tidak berlaku lagi (ABS-01). */
type Perubahan = { data: Prisma.SesiUjianUncheckedUpdateInput; catatan: Catatan[]; pesan: string[]; lama: NilaiLog; baru: NilaiLog; capRuangTungguDihapus?: boolean };
const perubahanKosong = (): Perubahan => ({ data: {}, catatan: [], pesan: [], lama: {}, baru: {} });

/** Field isian yang dikenal `ubahSesi()`; yang tidak dikirim tidak diubah. */
const FIELD_JAM = ['tanggal', 'jamMulai', 'jamSelesai'] as const;
const FIELD_LAIN = ['paketId', 'kelasIds', 'batasTerlambat', 'ruang', 'pengawasIds'] as const;

/**
 * Mengubah sesi dari isian form (Raka #10, #11, #12). Hanya field yang dikirim dan nilainya berbeda yang diperiksa dan disimpan, semuanya atau tidak sama sekali.
 * - Jam mulai: hanya sebelum jam mulai lama, ke waktu yang belum lewat. Jam selesai: sampai sesi ditutup.
 * - Paket, kelas, dan batas terlambat: hanya sebelum ruang tunggu dibuka dan belum ada siswa yang masuk. Paket dan kelas sesi Susulan tetap.
 * - Ruang dan pengawas: sampai berita acara final.
 */
export async function ubahSesi(sesiId: number, b: Record<string, unknown>, pelaku: PelakuAdmin): Promise<{ pesan: string; token: string }> {
  if (![...FIELD_JAM, ...FIELD_LAIN].some((f) => b[f] !== undefined)) throw new GalatApi(400, 'Tidak ada yang diubah.');
  return prisma.$transaction(async (tx) => {
    const sesi = await kunciSesi(tx, sesiId);
    const now = new Date();
    const u = perubahanKosong();
    // Jam dihitung lebih dulu, supaya aturan paket/kelas bisa memeriksa ruang tunggu menurut jadwal lama maupun baru.
    await ubahJam(tx, sesi, b, now, u);
    await ubahIsi(tx, sesi, b, pelaku, now, u);
    ubahRuang(sesi, b, u);
    if (b.pengawasIds !== undefined) await ubahPengawas(tx, sesi, b.pengawasIds, u);
    await simpanPerubahan(tx, sesiId, u, pelaku);
    return { pesan: u.pesan.length ? u.pesan.join(' ') : 'Tidak ada perubahan.', token: (u.data.token as string | undefined) ?? sesi.token };
  }, PILIHAN_TX_SESI);
}

async function simpanPerubahan(tx: Tx, sesiId: number, u: Perubahan, pelaku: PelakuAdmin) {
  if (Object.keys(u.data).length) await tx.sesiUjian.update({ where: { id: sesiId }, data: u.data });
  // ABS-01: siswa yang memasukkan token di ruang tunggu jadwal lama tidak otomatis HADIR menurut jam mulai baru. Token tetap berlaku; cap baru diberikan
  // route GET ujian bila ia masih menunggu saat ruang tunggu jadwal baru terbuka. Dijalankan setelah pemeriksaan `adaSiswaMasuk()` di ubahIsi().
  if (u.capRuangTungguDihapus) await tx.pesertaSesi.updateMany({ where: { sesiId, jamMasuk: null, masukRuangTungguAt: { not: null } }, data: { masukRuangTungguAt: null } });
  if (Object.keys(u.baru).length) u.catatan.unshift({ kode: 'SESI_DIUBAH', data: { lama: u.lama, baru: u.baru } });
  await tulisLog(
    tx,
    u.catatan.map((c) => ({ kode: c.kode, aktorTipe: 'ADMIN' as const, aktorId: pelaku.admin.id, sesiId, data: { admin: pelaku.admin.nama, ...c.data }, ctx: pelaku.ctx })),
  );
}

async function ubahJam(tx: Tx, sesi: SesiTerkunci, b: Record<string, unknown>, now: Date, u: Perubahan) {
  if (FIELD_JAM.every((f) => b[f] === undefined)) return;
  const tanggal = b.tanggal === undefined ? isoTanggalWIB(sesi.mulai) : String(b.tanggal);
  // Isian form hanya sampai menit, jadi jam yang menitnya sama dianggap tidak diubah. Jam yang tidak dikirim tetap, kecuali tanggalnya diganti.
  const isian = (lama: Date, jamIsian: unknown) => {
    if (jamIsian === undefined && b.tanggal === undefined) return lama;
    const baru = waktuWIB(tanggal, jamIsian === undefined ? jam(lama) : String(jamIsian));
    return Math.floor(lama.getTime() / MENIT_MS) === Math.floor(baru.getTime() / MENIT_MS) ? lama : baru;
  };
  const mulai = isian(sesi.mulai, b.jamMulai);
  const selesai = isian(sesi.selesai, b.jamSelesai);
  if (mulai === sesi.mulai && selesai === sesi.selesai) return;

  if (sesi.rincianDihapusAt) throw new GalatApi(409, PESAN_RINCIAN_DIHAPUS);
  if (sesi.ditutupAt) throw new GalatApi(409, 'Sesi sudah ditutup, jadi jamnya tidak dapat diubah lagi.');
  if (beritaAcaraFinal(sesi)) throw new GalatApi(409, 'Berita acara sesi ini sudah final, jadi jamnya tidak dapat diubah lagi.');
  if (mulai !== sesi.mulai) {
    if (now >= sesi.mulai) throw new GalatApi(409, 'Jam mulai tidak dapat diubah karena ujian sudah dimulai.');
    if (mulai <= now) throw new GalatApi(400, 'Jam mulai sudah lewat. Pilih jam mulai yang belum lewat.');
  }
  periksaJadwal(mulai, selesai, now);

  Object.assign(u.data, { mulai, selesai });
  if (mulai !== sesi.mulai) u.capRuangTungguDihapus = true;
  const jamIso = (m: Date, s: Date) => ({ mulai: m.toISOString(), selesai: s.toISOString() });
  u.catatan.push({ kode: 'JAM_SESI_DIUBAH', data: { lama: jamIso(sesi.mulai, sesi.selesai), baru: jamIso(mulai, selesai) } });
  u.pesan.push(`Jam sesi diubah menjadi ${jam(mulai)}–${jam(selesai)} WIB.`);
  // SESI-03: token harus tetap unik di antara sesi yang waktunya beririsan dengan jadwal baru.
  if (await tokenDipakaiSesiLain(sesi.token, mulai, selesai, sesi.id, tx)) {
    const token = await tokenUnik(mulai, selesai, sesi.id, tx);
    u.data.token = token;
    u.catatan.push({ kode: 'TOKEN_DIUBAH', data: { cara: 'bentrok jadwal baru', lama: sesi.token, baru: token } });
    u.pesan.push(`Token lama dipakai sesi lain pada jam itu, jadi token diganti menjadi ${token}. Umumkan token baru kepada pengawas.`);
  }
}

/** Paket, kelas, dan batas terlambat. */
async function ubahIsi(tx: Tx, sesi: SesiTerkunci, b: Record<string, unknown>, pelaku: PelakuAdmin, now: Date, u: Perubahan) {
  const kelasLama = sesi.kelas.map((k) => k.kelasId);
  const kirimPaketKelas = b.paketId !== undefined || b.kelasIds !== undefined;
  const { paketId, kelasIds } = kirimPaketKelas ? bacaPaketKelas({ paketId: b.paketId ?? sesi.paketId, kelasIds: b.kelasIds ?? kelasLama }) : { paketId: sesi.paketId, kelasIds: kelasLama };
  const batas = b.batasTerlambat === undefined ? sesi.batasTerlambatMenit : bacaBatasTerlambat(b.batasTerlambat, sesi.batasTerlambatMenit);
  const gantiPaketKelas = paketId !== sesi.paketId || !samaIsinya(kelasIds, kelasLama);
  if (!gantiPaketKelas && batas === sesi.batasTerlambatMenit) return;

  if (gantiPaketKelas && sesi.tipe === 'SUSULAN') throw new GalatApi(409, 'Paket dan kelas sesi susulan mengikuti sesi regulernya, jadi tidak dapat diubah.');
  const mulaiBaru = (u.data.mulai as Date | undefined) ?? sesi.mulai;
  if (now >= bukaMasuk(sesi) || now >= bukaMasuk({ mulai: mulaiBaru, masukAwalMenit: sesi.masukAwalMenit }) || (await adaSiswaMasuk(tx, sesi.id))) {
    throw new GalatApi(409, 'Paket, kelas, dan batas terlambat hanya dapat diubah sebelum ruang tunggu dibuka dan sebelum ada siswa yang masuk.');
  }
  const { lama, baru } = u;
  if (batas !== sesi.batasTerlambatMenit) {
    lama.batasTerlambatMenit = sesi.batasTerlambatMenit;
    baru.batasTerlambatMenit = u.data.batasTerlambatMenit = batas;
  }
  if (gantiPaketKelas) {
    periksaCakupanPenuh(sesi, pelaku.grupIds);
    const { paket, kelas } = await periksaPaketKelas(tx, { paketId, kelasIds }, pelaku.grupIds);
    if (paketId !== sesi.paketId) {
      lama.paket = sesi.paket.judul;
      baru.paket = paket.judul;
      u.data.paketId = paketId;
    }
    if (!samaIsinya(kelasIds, kelasLama)) {
      lama.kelas = sesi.kelas.map((k) => k.kelas.nama);
      baru.kelas = kelas.map((k) => k.nama);
      baru.peserta = await selaraskanPeserta(tx, sesi.id, kelasLama, kelasIds);
    }
  }
  u.pesan.push('Data sesi disimpan.');
}

/**
 * Peserta kelas yang dilepas dihapus, dan siswa AKTIF semua kelas sesi yang belum menjadi peserta ditambahkan: dari kelas baru, juga dari kelas yang dipertahankan
 * (mis. siswa yang baru pindah ke kelas itu). Peserta yang sudah ada tidak disentuh. Hanya dipanggil selama paket/kelas masih boleh diubah. Mengembalikan jumlah peserta.
 */
async function selaraskanPeserta(tx: Tx, sesiId: number, kelasLama: readonly number[], kelasBaru: readonly number[]) {
  const dilepas = kelasLama.filter((id) => !kelasBaru.includes(id));
  const ditambah = kelasBaru.filter((id) => !kelasLama.includes(id));
  await tx.pesertaSesi.deleteMany({ where: { sesiId, kelasId: { in: dilepas } } });
  await tx.sesiKelas.deleteMany({ where: { sesiId, kelasId: { in: dilepas } } });
  await tx.sesiKelas.createMany({ data: ditambah.map((kelasId) => ({ sesiId, kelasId })) });
  const siswa = await siswaAktifTerkunci(tx, kelasBaru);
  // Siswa yang sudah menjadi peserta lewat kelas yang tetap (lalu pindah kelas) tidak didaftarkan dua kali.
  await tx.pesertaSesi.createMany({ data: siswa.map((s) => ({ sesiId, ...barisPeserta(s) })), skipDuplicates: true });
  const jumlah = await tx.pesertaSesi.count({ where: { sesiId } });
  if (!jumlah) throw new GalatApi(400, 'Kelas yang dipilih tidak punya siswa aktif.');
  return jumlah;
}

function ubahRuang(sesi: SesiTerkunci, b: Record<string, unknown>, u: Perubahan) {
  if (b.ruang === undefined) return;
  const ruang = bacaRuang(b.ruang);
  if (ruang === sesi.ruang) return;
  if (beritaAcaraFinal(sesi)) throw new GalatApi(409, 'Berita acara sesi ini sudah final, jadi ruang tidak dapat diubah lagi.');
  u.data.ruang = ruang;
  u.lama.ruang = sesi.ruang;
  u.baru.ruang = ruang;
  u.pesan.push(ruang ? `Ruang diatur: ${ruang}.` : 'Ruang dikosongkan.');
}

async function ubahPengawas(tx: Tx, sesi: SesiTerkunci, input: unknown, u: Perubahan) {
  const ids = await validasiPengawas(input, tx);
  if (samaIsinya(ids, sesi.pengawas.map((p) => p.guruId))) return;
  // Cetakan berita acara membaca pengawas langsung dari PengawasSesi, jadi setelah Final daftarnya harus terkunci.
  if (beritaAcaraFinal(sesi)) throw new GalatApi(409, 'Berita acara sesi ini sudah final, jadi pengawas tidak dapat diubah lagi.');
  await tx.pengawasSesi.deleteMany({ where: { sesiId: sesi.id } });
  await tx.pengawasSesi.createMany({ data: ids.map((guruId) => ({ sesiId: sesi.id, guruId })) });
  const nama = (await tx.guru.findMany({ where: { id: { in: ids } }, select: { nama: true }, orderBy: { nama: 'asc' } })).map((g) => g.nama);
  u.catatan.push({ kode: 'PENGAWAS_DIATUR', data: { pengawas: nama } });
  u.pesan.push(nama.length ? `Pengawas diatur: ${nama.join(', ')}.` : 'Semua pengawas dilepas dari sesi ini.');
}

/**
 * SESI-04: token manual (`token` 6 digit) atau dibuat ulang (`token` null). Baris sesi dikunci dan jadwalnya dibaca di bawah kunci, supaya keunikan token
 * diperiksa terhadap jam yang sama dengan yang mungkin sedang diubah bersamaan.
 */
export async function gantiToken(sesiId: number, tokenManual: string | null, pelaku: PelakuAdmin): Promise<string> {
  if (tokenManual !== null && !/^\d{6}$/.test(tokenManual)) throw new GalatApi(400, 'Token harus tepat 6 digit angka.');
  return prisma.$transaction(async (tx) => {
    const sesi = await kunciSesi(tx, sesiId);
    let token: string;
    if (tokenManual !== null) {
      if (await tokenDipakaiSesiLain(tokenManual, sesi.mulai, sesi.selesai, sesi.id, tx)) throw new GalatApi(409, 'Token sudah dipakai sesi lain yang waktunya bersamaan.');
      token = tokenManual;
    } else token = await tokenUnik(sesi.mulai, sesi.selesai, sesi.id, tx);
    const catatan = { kode: 'TOKEN_DIUBAH', data: { cara: tokenManual !== null ? 'manual' : 'buat ulang', lama: sesi.token, baru: token } };
    await simpanPerubahan(tx, sesiId, { ...perubahanKosong(), data: { token }, catatan: [catatan] }, pelaku);
    return token;
  }, PILIHAN_TX_SESI);
}

/** WAKTU-05: masuk lebih awal dan toleransi kumpul per sesi. */
export async function aturWaktuSesi(sesiId: number, isian: { masukAwalMenit: unknown; toleransiKumpulMenit: unknown }, pelaku: PelakuAdmin): Promise<string> {
  const masukAwal = Number(isian.masukAwalMenit);
  const kumpul = Number(isian.toleransiKumpulMenit);
  if (!Number.isInteger(masukAwal) || masukAwal < 0 || masukAwal > 60) throw new GalatApi(400, 'Masuk lebih awal harus bilangan bulat 0–60 menit.');
  if (!Number.isInteger(kumpul) || kumpul < 1 || kumpul > 60) throw new GalatApi(400, 'Toleransi kumpul harus bilangan bulat 1–60 menit.');
  const { toleransiEditMenit } = await getPengaturan();
  if (kumpul <= toleransiEditMenit) {
    throw new GalatApi(400, `Toleransi kumpul harus lebih dari toleransi edit (${toleransiEditMenit} menit), supaya siswa masih sempat menekan Kumpulkan setelah jawaban terkunci.`);
  }
  return prisma.$transaction(async (tx) => {
    const sesi = await kunciSesi(tx, sesiId);
    if (sesi.ditutupAt) throw new GalatApi(409, 'Sesi sudah ditutup.');
    const baru = { masukAwalMenit: masukAwal, toleransiKumpulMenit: kumpul };
    const lama = { masukAwalMenit: sesi.masukAwalMenit, toleransiKumpulMenit: sesi.toleransiKumpulMenit };
    await simpanPerubahan(tx, sesiId, { ...perubahanKosong(), data: baru, catatan: [{ kode: 'WAKTU_SESI_DIUBAH', data: { lama, baru } }] }, pelaku);
    return `Waktu sesi disimpan: masuk ${masukAwal} menit lebih awal, toleransi kumpul ${kumpul} menit.`;
  }, PILIHAN_TX_SESI);
}

/** Menghapus sesi beserta pesertanya, hanya selama belum ada siswa yang masuk (keputusan pemilik proyek 17 Des 2026). */
export async function hapusSesi(sesiId: number, pelaku: PelakuAdmin): Promise<void> {
  const lampiran = await prisma.$transaction(async (tx) => {
    const sesi = await kunciSesi(tx, sesiId);
    periksaCakupanPenuh(sesi, pelaku.grupIds);
    if (await tx.sesiUjian.count({ where: { sesiIndukId: sesiId } })) throw new GalatApi(409, 'Sesi ini punya sesi susulan, jadi tidak dapat dihapus. Hapus sesi susulannya lebih dulu.');
    if (beritaAcaraFinal(sesi)) throw new GalatApi(409, 'Berita acara sesi ini sudah final, jadi sesinya tidak dapat dihapus.');
    if (await adaSiswaMasuk(tx, sesiId)) throw new GalatApi(409, 'Sudah ada siswa yang masuk ke sesi ini, jadi sesinya tidak dapat dihapus.');
    const file = await tx.lampiranHitungan.findMany({ where: { peserta: { sesiId } }, select: { namaFile: true } });
    const peserta = await tx.pesertaSesi.count({ where: { sesiId } });
    // Kelas, peserta, pengawas, berita acara, dan lampiran ikut terhapus lewat cascade.
    await tx.sesiUjian.delete({ where: { id: sesiId } });
    const data = {
      mapel: sesi.paket.mapel.nama,
      jenisUjian: sesi.paket.jenisUjian,
      tipe: sesi.tipe,
      kelas: sesi.kelas.map((k) => k.kelas.nama),
      mulai: sesi.mulai.toISOString(),
      selesai: sesi.selesai.toISOString(),
      peserta,
    };
    await simpanPerubahan(tx, sesiId, { ...perubahanKosong(), catatan: [{ kode: 'SESI_DIHAPUS', data }] }, pelaku);
    return file;
  }, PILIHAN_TX_SESI);
  // Seharusnya kosong, karena lampiran hanya ada setelah siswa kumpul. File yang gagal dihapus tidak membatalkan penghapusan sesinya.
  for (const { namaFile } of lampiran) {
    await hapusLampiran(sesiId, namaFile).catch((e) => console.error(`Hapus sesi ${sesiId}: file lampiran ${namaFile} gagal dihapus.`, e));
  }
}
