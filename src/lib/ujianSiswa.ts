import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { acakDeterministik, acakPerTipe } from './acak';
import { siswaLogin } from './auth';
import { prisma } from './db';
import { GalatApi, jawabGalatApi } from './galatApi';
import { idSah } from './idParam';
import { daftarTeks } from './kolomJson';
import { bacaIsi } from './penilaian';
import { MENIT_MS } from './satuanWaktu';
import { getPengaturan } from './settings';
import { batasEdit, batasKumpul, bukaMasuk, faseSesi, Toleransi, toleransiSesi } from './waktu';

export type Langkah = 'BELUM_MULAI' | 'TOKEN' | 'KONFIRMASI' | 'KERJAKAN' | 'SELESAI' | 'TERTUTUP' | 'BELUM_FINAL' | 'MENUNGGU';

/** Penangkap galat route ujian siswa: `GalatApi` seperti route lain (P3-26), ditambah P2025 yang dijawab 404. */
export function jawabGalat(e: unknown) {
  // P2025: baris peserta atau sesinya hilang di tengah permintaan, mis. sesi dihapus admin tepat saat siswa masuk (Raka #11).
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
    console.error(e);
    return NextResponse.json({ pesan: 'Sesi ujian ini tidak ditemukan. Mungkin baru saja dihapus atau diubah admin.' }, { status: 404 });
  }
  return jawabGalatApi(e);
}

/** Memuat konteks ujian untuk siswa yang sedang login; melempar GalatApi bila tidak berhak. */
export async function konteksUjian(sesiId: number) {
  const login = await siswaLogin();
  if (!login) throw new GalatApi(401, 'Sesi login berakhir. Silakan login kembali.', 'LOGIN');
  // P3-15: `sesiId` dari URL yang bukan bilangan bulat positif (mis. NaN) dijawab seperti peserta tidak ditemukan, bukan galat 500 dari Prisma.
  if (!idSah(sesiId)) throw new GalatApi(404, 'Anda tidak terdaftar sebagai peserta sesi ini.');
  const peserta = await prisma.pesertaSesi.findUnique({
    where: { sesiId_siswaId: { sesiId, siswaId: login.siswa.id } },
    include: { sesi: { include: { paket: { include: { mapel: true } } } } },
  });
  if (!peserta) throw new GalatApi(404, 'Anda tidak terdaftar sebagai peserta sesi ini.');
  const pengaturan = await getPengaturan();
  // Toleransi efektif sesi ini. Sakelar global yang dibaca konsumen konteks (suara sirine, durasi unggah) ikut dibawa.
  const t = { ...toleransiSesi(peserta.sesi, pengaturan), suaraSirine: pengaturan.suaraSirine, durasiUnggahFotoMenit: pengaturan.durasiUnggahFotoMenit };
  const now = new Date();
  const fase = faseSesi(peserta.sesi, t, now);
  const tokenOk = peserta.tokenLoginId === login.sesiLogin.id;

  let langkah: Langkah;
  if (peserta.jamKumpul) langkah = 'SELESAI';
  else if (fase === 'BELUM_MULAI') {
    // Ruang tunggu: token & konfirmasi dibuka masukAwalMenit sebelum jam mulai; soal tetap terbuka tepat jam mulai.
    if (now < bukaMasuk(peserta.sesi)) langkah = 'BELUM_MULAI';
    else if (peserta.sesi.paket.status !== 'FINAL') langkah = 'BELUM_FINAL';
    else if (!tokenOk) langkah = 'TOKEN';
    else langkah = 'MENUNGGU';
  } else if (fase === 'DITUTUP') langkah = 'TERTUTUP';
  else if (!peserta.jamMasuk && fase !== 'BERLANGSUNG') langkah = 'TERTUTUP'; // WAKTU-04
  else if (peserta.sesi.paket.status !== 'FINAL') langkah = 'BELUM_FINAL';
  else if (!tokenOk) langkah = 'TOKEN';
  else if (!peserta.jamMasuk) langkah = 'KONFIRMASI';
  else langkah = 'KERJAKAN';

  return { login, peserta, sesi: peserta.sesi, t, now, fase, langkah };
}

export function waktuSesi(sesi: { mulai: Date; selesai: Date; masukAwalMenit: number }, t: Toleransi) {
  return {
    mulai: sesi.mulai.toISOString(),
    selesai: sesi.selesai.toISOString(),
    bukaMasuk: bukaMasuk(sesi).toISOString(),
    batasEdit: batasEdit(sesi.selesai, t).toISOString(),
    batasKumpul: batasKumpul(sesi.selesai, t).toISOString(),
  };
}

const UMUR_CACHE_SOAL_MS = 5 * MENIT_MS;

/** Isi soal dan opsi satu paket tanpa kunci jawaban, pedoman, dan bobot (hanya kolom yang dikirim ke siswa). */
function muatSoalPaket(paketId: number) {
  return prisma.soal.findMany({
    where: { paketId },
    orderBy: { nomor: 'asc' },
    select: { id: true, nomor: true, tipe: true, teks: true, gambar: true, hitungan: true, opsi: { orderBy: { urutan: 'asc' }, select: { id: true, teks: true } } },
  });
}

type SoalPaket = Awaited<ReturnType<typeof muatSoalPaket>>;

/**
 * Cache soal mentah per paket di memori proses, untuk GET langkah KERJAKAN. Di jam mulai ratusan siswa memuat soal
 * hampir serentak, dan tanpa cache setiap permintaan memuat semua soal dan opsi dari DB.
 * Aman karena siswa baru sampai KERJAKAN setelah sesi dimulai, dan paket terkunci permanen setelah sesi pertama
 * yang memakainya dimulai (`paketTerkunci()`): soal, opsi, dan status Draf tidak bisa diubah lagi. Route `jawaban`
 * juga membaca cache ini lewat `soalRingkasPaket()` untuk memvalidasi jawaban (Jo #8, P3-53), jadi satu paket hanya
 * memicu satu query per 5 menit. Kalau suatu saat soal bisa diubah setelah sesi dimulai, cache ini harus dibuang.
 * Yang disimpan adalah Promise, jadi permintaan serentak saat cache kosong hanya memicu satu query. Isi cache tidak
 * pernah diubah: pengacakan per siswa selalu menghasilkan array dan objek baru.
 * Setelah `dev:reset` (id paket bisa terpakai ulang), server memang wajib dimatikan dulu, jadi cache ikut kosong.
 */
const cacheSoalPaket = new Map<number, { dimuat: number; soal: Promise<SoalPaket> }>();

function entriCacheSegar(paketId: number, sekarang = Date.now()) {
  const ada = cacheSoalPaket.get(paketId);
  return ada && sekarang - ada.dimuat < UMUR_CACHE_SOAL_MS ? ada : null;
}

/** Hanya untuk pemanggil setelah sesi dimulai (lihat komentar `cacheSoalPaket`). */
function soalPaketTercache(paketId: number) {
  const sekarang = Date.now();
  const ada = entriCacheSegar(paketId, sekarang);
  if (ada) return ada.soal;
  // Entri kedaluwarsa paket lain ikut dibuang agar Map tidak terus tumbuh.
  for (const [id, e] of cacheSoalPaket) if (sekarang - e.dimuat >= UMUR_CACHE_SOAL_MS) cacheSoalPaket.delete(id);
  const soal = muatSoalPaket(paketId);
  const entri = { dimuat: sekarang, soal };
  cacheSoalPaket.set(paketId, entri);
  // Query gagal tidak boleh tersimpan: permintaan berikutnya mencoba lagi.
  soal.catch(() => {
    if (cacheSoalPaket.get(paketId) === entri) cacheSoalPaket.delete(paketId);
  });
  return soal;
}

export type SoalRingkas = { id: number; tipe: string; opsiIds: Set<number> };

/** Ringkasan per soal, dibuat sekali per daftar soal yang dimuat (daftar cache tidak pernah diubah). */
const ringkasanPerDaftar = new WeakMap<SoalPaket, Map<number, SoalRingkas>>();

function ringkasPerSoal(daftar: SoalPaket) {
  let hasil = ringkasanPerDaftar.get(daftar);
  if (!hasil) {
    hasil = new Map(daftar.map((s) => [s.id, { id: s.id, tipe: s.tipe, opsiIds: new Set(s.opsi.map((o) => o.id)) }]));
    ringkasanPerDaftar.set(daftar, hasil);
  }
  return hasil;
}

/**
 * Ringkasan soal paket (tipe dan id opsi) untuk validasi jawaban di route `jawaban` (P3-53). Memakai cache yang sama
 * dengan GET KERJAKAN, jadi tidak ada query tambahan. Bila ada `soalId` yang tidak ada di daftar (mis. setelah data
 * pengembangan di-reset), entri cache paket ini dibuang dan daftar dimuat sekali lagi. Bila id itu tetap tidak ada,
 * map dikembalikan apa adanya, dan route yang menolak id tersebut.
 */
export async function soalRingkasPaket(paketId: number, soalIds: number[]): Promise<Map<number, SoalRingkas>> {
  const muat = soalPaketTercache(paketId);
  const ringkas = ringkasPerSoal(await muat);
  if (soalIds.every((id) => ringkas.has(id))) return ringkas;
  // Hanya entri yang kita baca ini yang dibuang, supaya muatan baru dari permintaan lain tidak ikut hilang.
  if (cacheSoalPaket.get(paketId)?.soal === muat) cacheSoalPaket.delete(paketId);
  return ringkasPerSoal(await soalPaketTercache(paketId));
}

export type SakelarAcak = { acakSoal: boolean; acakOpsi: boolean };

/**
 * Soal untuk perangkat siswa, tanpa kunci jawaban. Pengacakan per siswa mengikuti sakelar paket:
 * opsi PG/PGK (`acakOpsi`, SOAL-10) dan urutan soal di dalam kelompok tipe yang sama (`acakSoal`, Jo #1).
 * `nomor` adalah nomor tampil di perangkat siswa (urutan setelah diacak), sedangkan `nomorAsli` nomor di paket.
 * Log, koreksi, dan rekap tetap memakai nomor asli dari database.
 * Hanya dipanggil untuk langkah KERJAKAN (setelah sesi dimulai), karena isi soal diambil dari `cacheSoalPaket`.
 * `sakelar` boleh diisi dari paket yang sudah dimuat `konteksUjian()`, supaya tidak ada query paket lagi.
 */
export async function soalUntukSiswa(paketId: number, seed: number, sakelar?: SakelarAcak) {
  const [paket, soal] = await Promise.all([
    sakelar ?? prisma.paketSoal.findUniqueOrThrow({ where: { id: paketId }, select: { acakSoal: true, acakOpsi: true } }),
    soalPaketTercache(paketId),
  ]);
  // acakPerTipe() dan acakDeterministik() selalu mengembalikan array baru, dan setiap soal/opsi dipetakan ke objek
  // baru di bawah, jadi data di cache tidak pernah ikut berubah.
  const urutan = paket.acakSoal ? acakPerTipe(soal, seed) : soal;
  return urutan.map((s, i) => {
    const opsi = s.opsi.map((o) => ({ id: o.id, teks: o.teks }));
    return {
      id: s.id,
      nomor: i + 1,
      nomorAsli: s.nomor,
      tipe: s.tipe,
      teks: s.teks,
      gambar: daftarTeks(s.gambar),
      hitungan: s.hitungan,
      opsi: paket.acakOpsi && (s.tipe === 'PG' || s.tipe === 'PGK') ? acakDeterministik(opsi, seed, s.id) : opsi,
    };
  });
}

/**
 * Apakah siswa wajib mengunggah foto lembar hitungan (Jo #2, Saran #3). Mengikuti sakelar `fotoHitungan` paket, bukan
 * ada-tidaknya soal hitungan: sakelar itu menyala otomatis saat soal hitungan disimpan (lihat perluNyalakanFoto).
 */
export async function wajibFotoHitungan(paketId: number) {
  return (await prisma.paketSoal.findUnique({ where: { id: paketId }, select: { fotoHitungan: true } }))?.fotoHitungan ?? false;
}

/**
 * Jumlah soal dan penanda foto hitungan untuk langkah KONFIRMASI dan ruang tunggu (P3-45). Langkah itu tidak butuh
 * isi soal, jadi cukup query ringan yang berjalan paralel, bukan `soalUntukSiswa()` yang memuat semua soal dan opsi.
 * Ringkasan ini sendiri tidak mengisi cache, karena ruang tunggu terjadi sebelum jam mulai, saat paket Final masih
 * bisa dikembalikan ke Draf dan diubah guru. Bila cache soal paket ini sudah terisi (hanya oleh langkah KERJAKAN,
 * jadi paketnya sudah terkunci permanen), jumlah soal diambil dari cache tanpa query hitung.
 * `adaHitungan` mengikuti sakelar foto paket (Saran #3), bukan isi soal, sehingga selalu dibaca dari paket.
 */
export async function ringkasanSoal(paketId: number) {
  const adaHitungan = await wajibFotoHitungan(paketId);
  const tercache = entriCacheSegar(paketId);
  if (tercache) {
    // Bila query cache itu gagal, jumlah soal tetap dihitung lewat query biasa di bawah.
    const soal = await tercache.soal.catch(() => null);
    if (soal) return { jumlahSoal: soal.length, adaHitungan };
  }
  const jumlahSoal = await prisma.soal.count({ where: { paketId } });
  return { jumlahSoal, adaHitungan };
}

export async function jawabanPeserta(pesertaId: number) {
  const rows = await prisma.jawaban.findMany({ where: { pesertaId } });
  return Object.fromEntries(rows.map((r) => [r.soalId, { isi: bacaIsi(r.isi), ragu: r.ragu }]));
}
