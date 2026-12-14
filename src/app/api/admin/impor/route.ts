import bcrypt from 'bcryptjs';
import type { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { aksesAdmin } from '@/lib/adminApi';
import { PESAN_BUKAN_UTAMA_GURU, terjemahkanGalatPrisma, type DataGuru, type DataSiswa } from '@/lib/dataMaster';
import { prisma } from '@/lib/db';
import { bacaSheetImpor } from '@/lib/excelImpor';
import { GalatApi, jawabGalatApi } from '@/lib/guruApi';
import {
  barisTerisi,
  BATAS_BARIS_IMPOR,
  headerCocok,
  jenisImporDari,
  KOLOM_IMPOR,
  kumpulkanNilai,
  periksaBarisGuru,
  periksaBarisSiswa,
  terlampauiBatasBaris,
  type BarisBersih,
  type HasilPeriksa,
  type KonteksGuru,
  type KonteksSiswa,
} from '@/lib/imporDataMaster';
import { catatLog, konteksDari } from '@/lib/log';

const MAKS_BERKAS = 2 * 1024 * 1024;
const JUMLAH_CONTOH = 10;
const PESAN_FORMAT = 'Berkas harus .xlsx dari templat impor.';
const PESAN_BATAL = 'Impor dibatalkan. Perbaiki baris yang bergalat, lalu unggah ulang berkasnya.';
/** Pesan untuk galat unik saat menyimpan (balapan dengan input lain). Kuncinya nama kolom atau constraint. */
const GALAT_UNIK = {
  nis: 'NIS sudah dipakai siswa lain.',
  nisn: 'NISN sudah dipakai siswa lain.',
  nomorInduk: 'Nomor induk sudah dipakai guru lain.',
};

/**
 * Impor data master dari Excel (multipart: berkas, jenis, mode). `pratinjau` hanya memeriksa.
 * `simpan` menulis semua baris sekaligus, atau tidak sama sekali bila ada satu baris bergalat.
 */
export async function POST(req: Request) {
  try {
    const a = await aksesAdmin();
    const form = await req.formData().catch(() => null);
    if (!form) throw new GalatApi(400, PESAN_FORMAT);
    const jenis = jenisImporDari(form.get('jenis'));
    if (jenis === 'guru' && a.admin.peran !== 'UTAMA') throw new GalatApi(403, PESAN_BUKAN_UTAMA_GURU);
    const mode = modeDari(form.get('mode'));
    const berkas = form.get('berkas');
    if (!(berkas instanceof File)) throw new GalatApi(400, 'Berkas tidak ditemukan.');
    if (berkas.size > MAKS_BERKAS) throw new GalatApi(400, 'Ukuran berkas maksimal 2 MB.');
    const isi = await berkas.arrayBuffer();
    if (!Buffer.from(isi).subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) throw new GalatApi(400, PESAN_FORMAT);
    const sheet = await bacaSheetImpor(isi, KOLOM_IMPOR[jenis].length);
    if (!sheet) throw new GalatApi(400, PESAN_FORMAT);
    const [header = [], ...baris] = sheet;
    if (!headerCocok(header, jenis)) throw new GalatApi(400, 'Header kolom tidak sesuai templat. Unduh templat terbaru, lalu isi ulang.');
    if (terlampauiBatasBaris(baris)) throw new GalatApi(400, `Maksimal ${BATAS_BARIS_IMPOR} baris data per impor. Bagi berkas menjadi beberapa impor.`);

    const catat = (jumlah: number) => catatLog({ kode: 'IMPOR_DATA_MASTER', aktorTipe: 'ADMIN', aktorId: a.admin.id, data: { jenis, jumlah }, ctx: konteksDari(req) });
    if (jenis === 'siswa') {
      const hasil = periksaBarisSiswa(baris, await kontekSiswa(baris, a.grupIds));
      return tanggapi(baris, hasil, mode, async (valid) => {
        await simpanSiswa(valid);
        await catat(valid.length);
      });
    }
    const hasil = periksaBarisGuru(baris, await kontekGuru(baris));
    return tanggapi(baris, hasil, mode, async (valid) => {
      await simpanGuru(valid);
      await catat(valid.length);
    });
  } catch (e) {
    return jawabGalatApi(terjemahkanGalatPrisma(e, GALAT_UNIK));
  }
}

type Mode = 'pratinjau' | 'simpan';

function modeDari(nilai: unknown): Mode {
  if (nilai === 'pratinjau' || nilai === 'simpan') return nilai;
  throw new GalatApi(400, 'Mode impor harus pratinjau atau simpan.');
}

async function tanggapi<T>(baris: string[][], hasil: HasilPeriksa<T>, mode: Mode, simpan: (valid: BarisBersih<T>[]) => Promise<void>): Promise<Response> {
  const laporan = {
    jumlahBaris: barisTerisi(baris).length,
    jumlahValid: hasil.valid.length,
    galat: hasil.galat,
    contoh: hasil.valid.slice(0, JUMLAH_CONTOH).map(({ baris: nomor, nilai }) => ({ baris: nomor, nilai })),
  };
  if (mode === 'pratinjau') return NextResponse.json(laporan);
  if (hasil.galat.length > 0) return NextResponse.json({ ...laporan, pesan: PESAN_BATAL }, { status: 400 });
  if (hasil.valid.length === 0) return NextResponse.json({ ...laporan, pesan: 'Tidak ada baris data yang bisa diimpor.' }, { status: 400 });
  await simpan(hasil.valid);
  return NextResponse.json({ ok: true, jumlah: hasil.valid.length });
}

/** Konteks dari database hanya untuk nilai yang muncul di berkas, supaya query tetap kecil. */
async function kontekSiswa(baris: string[][], grupIds: number[]): Promise<KonteksSiswa> {
  const kelas = await prisma.kelas.findMany({ select: { id: true, nama: true, grupId: true } });
  const siswa = await prisma.siswa.findMany({
    where: { OR: [{ nis: { in: kumpulkanNilai(baris, 'siswa', 'NIS') } }, { nisn: { in: kumpulkanNilai(baris, 'siswa', 'NISN') } }] },
    select: { nis: true, nisn: true },
  });
  return {
    kelasPerNama: new Map(kelas.map((k): [string, { id: number; dalamCakupan: boolean }] => [k.nama, { id: k.id, dalamCakupan: grupIds.includes(k.grupId) }])),
    nisAda: new Set(siswa.map((s) => s.nis)),
    nisnAda: new Set(siswa.flatMap((s) => (s.nisn ? [s.nisn] : []))),
  };
}

async function kontekGuru(baris: string[][]): Promise<KonteksGuru> {
  const guru = await prisma.guru.findMany({ where: { nomorInduk: { in: kumpulkanNilai(baris, 'guru', 'Nomor Induk') } }, select: { nomorInduk: true } });
  return { nomorIndukAda: new Set(guru.map((g) => g.nomorInduk)) };
}

/**
 * Password awal = tanggal lahir. Bcrypt cost 10 cukup berat, jadi siswa yang tanggal lahirnya sama memakai satu hash.
 * Hanya mengurangi hash yang berulang, bukan semua hash, karena tanggal lahir yang berbeda tetap di-hash sendiri.
 */
async function simpanSiswa(valid: BarisBersih<DataSiswa>[]) {
  const hashPerTanggal = new Map<string, string>();
  const siap: Prisma.SiswaCreateManyInput[] = [];
  for (const { data } of valid) {
    const passwordHash = hashPerTanggal.get(data.tglLahir) ?? (await bcrypt.hash(data.tglLahir, 10));
    hashPerTanggal.set(data.tglLahir, passwordHash);
    siap.push({ ...data, passwordHash, passwordTeks: data.tglLahir });
  }
  // createMany sudah satu pernyataan INSERT, jadi atomik. Transaksi dipakai supaya jelas bahwa semua baris ditulis bersama.
  await prisma.$transaction([prisma.siswa.createMany({ data: siap })]);
}

/** Sama seperti siswa. Guru wajib mengganti password saat login pertama. */
async function simpanGuru(valid: BarisBersih<DataGuru>[]) {
  const hashPerTanggal = new Map<string, string>();
  const siap: Prisma.GuruCreateManyInput[] = [];
  for (const { data } of valid) {
    const passwordHash = hashPerTanggal.get(data.tglLahir) ?? (await bcrypt.hash(data.tglLahir, 10));
    hashPerTanggal.set(data.tglLahir, passwordHash);
    siap.push({ ...data, passwordHash, passwordTeks: data.tglLahir, harusGantiPassword: true });
  }
  await prisma.$transaction([prisma.guru.createMany({ data: siap })]);
}
