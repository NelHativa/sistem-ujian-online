import { NextResponse } from 'next/server';
import { acakDeterministik, acakPerTipe } from './acak';
import { siswaLogin } from './auth';
import { prisma } from './db';
import { idSah } from './idParam';
import { daftarTeks } from './kolomJson';
import { parseIsi } from './penilaian';
import { getPengaturan } from './settings';
import { batasEdit, batasKumpul, bukaMasuk, faseSesi, Toleransi, toleransiSesi } from './waktu';

export type Langkah = 'BELUM_MULAI' | 'TOKEN' | 'KONFIRMASI' | 'KERJAKAN' | 'SELESAI' | 'TERTUTUP' | 'BELUM_FINAL' | 'MENUNGGU';

export class GalatUjian extends Error {
  constructor(
    public status: number,
    public pesan: string,
    public kode?: string,
  ) {
    super(pesan);
  }
}

export function jawabGalat(e: unknown) {
  if (e instanceof GalatUjian) return NextResponse.json({ pesan: e.pesan, kode: e.kode }, { status: e.status });
  console.error(e);
  return NextResponse.json({ pesan: 'Terjadi kesalahan di server.' }, { status: 500 });
}

/** Memuat konteks ujian untuk siswa yang sedang login; melempar GalatUjian bila tidak berhak. */
export async function konteksUjian(sesiId: number) {
  const login = await siswaLogin();
  if (!login) throw new GalatUjian(401, 'Sesi login berakhir. Silakan login kembali.', 'LOGIN');
  // P3-15: `sesiId` dari URL yang bukan bilangan bulat positif (mis. NaN) dijawab seperti peserta tidak ditemukan, bukan galat 500 dari Prisma.
  if (!idSah(sesiId)) throw new GalatUjian(404, 'Anda tidak terdaftar sebagai peserta sesi ini.');
  const peserta = await prisma.pesertaSesi.findUnique({
    where: { sesiId_siswaId: { sesiId, siswaId: login.siswa.id } },
    include: { sesi: { include: { paket: { include: { mapel: true } } } } },
  });
  if (!peserta) throw new GalatUjian(404, 'Anda tidak terdaftar sebagai peserta sesi ini.');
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

/**
 * Soal untuk perangkat siswa, tanpa kunci jawaban. Pengacakan per siswa mengikuti sakelar paket:
 * opsi PG/PGK (`acakOpsi`, SOAL-10) dan urutan soal di dalam kelompok tipe yang sama (`acakSoal`, Jo #1).
 * `nomor` adalah nomor tampil di perangkat siswa (urutan setelah diacak), sedangkan `nomorAsli` nomor di paket.
 * Log, koreksi, dan rekap tetap memakai nomor asli dari database.
 */
export async function soalUntukSiswa(paketId: number, seed: number) {
  const [paket, soal] = await Promise.all([
    prisma.paketSoal.findUniqueOrThrow({ where: { id: paketId }, select: { acakSoal: true, acakOpsi: true } }),
    prisma.soal.findMany({
      where: { paketId },
      orderBy: { nomor: 'asc' },
      include: { opsi: { orderBy: { urutan: 'asc' } } },
    }),
  ]);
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

/** Apakah paket punya soal hitungan (Jo #2). Cukup satu baris, tanpa memuat isi soal (P3-45). */
export async function adaSoalHitungan(paketId: number) {
  return (await prisma.soal.findFirst({ where: { paketId, hitungan: true }, select: { id: true } })) !== null;
}

/**
 * Jumlah soal dan penanda soal hitungan untuk langkah KONFIRMASI (P3-45). Langkah itu tidak butuh isi soal,
 * jadi cukup query ringan yang berjalan paralel, bukan `soalUntukSiswa()` yang memuat semua soal dan opsi.
 */
export async function ringkasanSoal(paketId: number) {
  const [jumlahSoal, adaHitungan] = await Promise.all([prisma.soal.count({ where: { paketId } }), adaSoalHitungan(paketId)]);
  return { jumlahSoal, adaHitungan };
}

export async function jawabanPeserta(pesertaId: number) {
  const rows = await prisma.jawaban.findMany({ where: { pesertaId } });
  return Object.fromEntries(rows.map((r) => [r.soalId, { isi: parseIsi(r.isi), ragu: r.ragu }]));
}
