// Aturan kenaikan kelas lewat templat Excel (Raka #9). Fungsi murni tanpa akses database, aman diimpor komponen klien.
// Berkasnya dibuat dan dibaca di excelKenaikan.ts; query dan transaksinya di terapkanKenaikan.ts.
import type { StatusSiswa } from '@prisma/client';
import { pesanGalatRumus } from './galatRumus';
import type { GalatBaris } from './imporDataMaster';

/** Urutan kolom di templat dan di berkas yang diunggah. */
export const KOLOM_KENAIKAN = [
  { nama: 'NIS', lebar: 14, keterangan: 'Sudah terisi, jangan diubah.' },
  { nama: 'NISN', lebar: 16, keterangan: 'Sudah terisi, jangan diubah. Kosong bila belum tercatat.' },
  { nama: 'Nama', lebar: 32, keterangan: 'Sudah terisi, jangan diubah. Dicocokkan dengan NIS, supaya baris yang tertukar ketahuan.' },
  { nama: 'Kelas lama', lebar: 16, keterangan: 'Kelas siswa sekarang. Sudah terisi, jangan diubah.' },
  { nama: 'Status siswa', lebar: 16, keterangan: 'Wajib. Pilih Naik kelas, Tinggal kelas, Lulus, Pindah, atau Keluar.' },
  {
    nama: 'Kelas baru',
    lebar: 16,
    keterangan: 'Naik kelas: wajib, tepat satu tingkat di atas kelas lama. Tinggal kelas: kosongkan bila kelasnya tetap, atau pilih kelas lain setingkat. Lulus, Pindah, dan Keluar: kosongkan.',
  },
] as const;

export const LABEL_KENAIKAN = { NAIK: 'Naik kelas', TINGGAL: 'Tinggal kelas', LULUS: 'Lulus', PINDAH: 'Pindah', KELUAR: 'Keluar' } as const;
export type StatusKenaikan = keyof typeof LABEL_KENAIKAN;
export const DAFTAR_STATUS_KENAIKAN = Object.keys(LABEL_KENAIKAN) as StatusKenaikan[];

const STATUS_SISWA: Record<StatusKenaikan, StatusSiswa> = { NAIK: 'AKTIF', TINGGAL: 'AKTIF', LULUS: 'LULUS', PINDAH: 'PINDAH', KELUAR: 'KELUAR' };
const TINGKAT_BERIKUT: Record<string, string | undefined> = { X: 'XI', XI: 'XII' };

export const BATAS_BARIS_KENAIKAN = 3000;
export const PESAN_BUKAN_UTAMA_KENAIKAN = 'Hanya Admin Utama yang dapat mengelola kenaikan kelas dan data tahun ajaran.';

export type KelasKenaikan = { id: number; nama: string; tingkat: string };
export type SiswaKenaikan = { id: number; nis: string; nisn: string | null; nama: string; status: StatusSiswa; kelasId: number };
/** `pesertaTerbuka`: id siswa yang menjadi peserta sesi yang belum ditutup. */
export type KonteksKenaikan = { siswa: readonly SiswaKenaikan[]; kelas: readonly KelasKenaikan[]; pesertaTerbuka: ReadonlySet<number> };

/** Satu baris yang lolos. `kelasBaruId` sama dengan kelas lama untuk siswa yang tetap, lulus, pindah, atau keluar. */
export type BarisKenaikan = { baris: number; siswaId: number; status: StatusKenaikan; kelasLamaId: number; kelasBaruId: number };
export type HasilKenaikan = { valid: BarisKenaikan[]; galat: GalatBaris[] };
export type Perpindahan = { dari: string; ke: string; jumlah: number };
export type RingkasanKenaikan = { perStatus: Record<StatusKenaikan, number>; perpindahan: Perpindahan[] };

export const headerKenaikanCocok = (header: readonly string[]) => KOLOM_KENAIKAN.every((k, i) => (header[i] ?? '').trim() === k.nama);

const samakanNama = (nama: string) => nama.trim().replace(/\s+/g, ' ').toLowerCase();

const barisKosong = (sel: readonly string[]) => sel.every((s) => s.trim() === '');
export const barisTerisiKenaikan = (baris: readonly string[][]) => baris.filter((sel) => !barisKosong(sel));

/** `baris` berisi baris data saja (tanpa header): elemen ke-0 adalah baris 2 di Excel. Tiap baris bergalat dilaporkan dengan galat pertamanya. */
export function periksaKenaikan(baris: readonly string[][], konteks: KonteksKenaikan): HasilKenaikan {
  const siswaPerNis = new Map(konteks.siswa.map((s) => [s.nis, s]));
  const kelasPerNama = new Map(konteks.kelas.map((k) => [k.nama, k]));
  const kelasPerId = new Map(konteks.kelas.map((k) => [k.id, k]));
  const nisDiFile = new Map<string, number>();
  const hasil: HasilKenaikan = { valid: [], galat: [] };

  baris.forEach((sel, i) => {
    if (barisKosong(sel)) return;
    const nomor = i + 2;
    const [nis, nisn, nama, kelasLama, status, kelasBaru] = KOLOM_KENAIKAN.map((_, n) => (sel[n] ?? '').trim());
    const pertama = nisDiFile.get(nis);
    if (nis && pertama === undefined) nisDiFile.set(nis, nomor);
    const siswa = siswaPerNis.get(nis);
    const lama = siswa && kelasPerId.get(siswa.kelasId);

    let alasan = pesanGalatRumus(sel, KOLOM_KENAIKAN);
    if (alasan) {
      // Galat rumus dilaporkan lebih dulu, karena isi kolomnya tidak bisa dipercaya.
    } else if (!nis) alasan = 'NIS belum diisi.';
    else if (pertama !== undefined) alasan = `NIS ${nis} sama dengan baris ${pertama} di file ini.`;
    else if (!siswa || !lama) alasan = `NIS "${nis}" tidak ditemukan di Data master. Bila NIS-nya diawali nol, mungkin nol di depan hilang di Excel; unduh templat terbaru.`;
    else if (siswa.status !== 'AKTIF') alasan = `${siswa.nama} tidak lagi berstatus Aktif. Unduh templat terbaru.`;
    else if (samakanNama(nama) !== samakanNama(siswa.nama)) alasan = `Nama "${nama}" tidak cocok dengan NIS ${nis} milik ${siswa.nama}. Mungkin hanya sebagian kolom yang terurut; unduh templat terbaru.`;
    else if (nisn !== (siswa.nisn ?? '')) alasan = `NISN tidak cocok dengan data ${siswa.nama}. Mungkin nol di depan hilang di Excel, atau barisnya tertukar. Unduh templat terbaru.`;
    else if (kelasLama !== lama.nama) alasan = `${siswa.nama} sekarang di kelas ${lama.nama}, bukan "${kelasLama}". Unduh templat terbaru, lalu isi ulang.`;
    else if (konteks.pesertaTerbuka.has(siswa.id)) alasan = `${siswa.nama} masih menjadi peserta sesi ujian yang belum ditutup.`;
    else {
      const tujuan = tujuanKenaikan(status, kelasBaru, lama, kelasPerNama);
      if (typeof tujuan !== 'string') {
        hasil.valid.push({ baris: nomor, siswaId: siswa.id, status: tujuan.status, kelasLamaId: lama.id, kelasBaruId: tujuan.kelas.id });
        return;
      }
      alasan = tujuan;
    }
    hasil.galat.push({ baris: nomor, pesan: alasan });
  });
  return hasil;
}

/** Status dan kelas tujuan satu baris, atau pesan galat bila isian Status siswa dan Kelas baru tidak sah. */
function tujuanKenaikan(
  teksStatus: string,
  namaBaru: string,
  lama: KelasKenaikan,
  kelasPerNama: ReadonlyMap<string, KelasKenaikan>,
): { status: StatusKenaikan; kelas: KelasKenaikan } | string {
  if (!teksStatus) return 'Status siswa belum diisi.';
  const status = DAFTAR_STATUS_KENAIKAN.find((s) => LABEL_KENAIKAN[s].toLowerCase() === teksStatus.toLowerCase());
  if (!status) return `Status siswa "${teksStatus}" tidak dikenal. Pilih dari daftar di templat.`;
  const baru = namaBaru ? kelasPerNama.get(namaBaru) : lama;
  const tidakDikenal = `Kelas baru "${namaBaru}" tidak dikenal. Pilih dari daftar di templat.`;

  if (status === 'NAIK') {
    const berikut = TINGKAT_BERIKUT[lama.tingkat];
    if (!berikut) return `Kelas ${lama.tingkat} tidak bisa naik kelas. Pakai status Lulus atau Tinggal kelas.`;
    if (!namaBaru) return 'Kelas baru wajib diisi untuk siswa yang naik kelas.';
    if (!baru) return tidakDikenal;
    return baru.tingkat === berikut ? { status, kelas: baru } : `Kelas baru ${baru.nama} tidak sesuai: dari ${lama.nama} harus tingkat ${berikut}.`;
  }
  if (status === 'TINGGAL') {
    if (!baru) return tidakDikenal;
    return baru.tingkat === lama.tingkat ? { status, kelas: baru } : `Siswa yang tinggal kelas harus di kelas setingkat (${lama.tingkat}). Kosongkan Kelas baru bila kelasnya tetap.`;
  }
  if (status === 'LULUS' && lama.tingkat !== 'XII') return 'Status Lulus hanya untuk siswa kelas XII.';
  return namaBaru ? `Kelas baru harus kosong untuk status ${LABEL_KENAIKAN[status]}.` : { status, kelas: lama };
}

/** Jumlah per status dan tabel perpindahan. Siswa yang lulus, pindah, atau keluar ditampilkan dengan statusnya sebagai tujuan. */
export function ringkasKenaikan(valid: readonly BarisKenaikan[], kelas: readonly KelasKenaikan[]): RingkasanKenaikan {
  const nama = new Map(kelas.map((k) => [k.id, k.nama]));
  const perStatus: Record<StatusKenaikan, number> = { NAIK: 0, TINGGAL: 0, LULUS: 0, PINDAH: 0, KELUAR: 0 };
  const perpindahan = new Map<string, Perpindahan>();
  for (const v of valid) {
    perStatus[v.status]++;
    const dari = nama.get(v.kelasLamaId) ?? '';
    const ke = STATUS_SISWA[v.status] === 'AKTIF' ? (nama.get(v.kelasBaruId) ?? '') : LABEL_KENAIKAN[v.status];
    const kunci = `${dari}|${ke}`;
    perpindahan.set(kunci, { dari, ke, jumlah: (perpindahan.get(kunci)?.jumlah ?? 0) + 1 });
  }
  const urut = (a: string, b: string) => a.localeCompare(b, 'id', { numeric: true });
  return { perStatus, perpindahan: [...perpindahan.values()].sort((a, b) => urut(a.dari, b.dari) || urut(a.ke, b.ke)) };
}

export type AnggotaKelas = { id: number; nama: string; nis: string; kelasId: number; noUrut: number };
export type PembaruanSiswa = { id: number; kelasId: number; status: StatusSiswa; noUrut: number };

/**
 * Baris Siswa yang harus ditulis. `aktif` = semua siswa AKTIF di kelas lama dan kelas baru yang terlibat, termasuk yang tidak ada di file.
 * noUrut disusun ulang menurut abjad nama hanya di kelas yang isinya berubah; siswa yang tidak lagi AKTIF tetap tercatat di kelas dan nomor terakhirnya.
 */
export function susunPembaruan(valid: readonly BarisKenaikan[], aktif: readonly AnggotaKelas[]): PembaruanSiswa[] {
  const perSiswa = new Map(valid.map((v) => [v.siswaId, v]));
  const berubah = new Set<number>();
  for (const v of valid) {
    if (STATUS_SISWA[v.status] !== 'AKTIF') berubah.add(v.kelasLamaId);
    else if (v.kelasBaruId !== v.kelasLamaId) berubah.add(v.kelasLamaId).add(v.kelasBaruId);
  }
  const hasil: PembaruanSiswa[] = [];
  const isi = new Map<number, AnggotaKelas[]>();
  for (const a of aktif) {
    const v = perSiswa.get(a.id);
    const status = v ? STATUS_SISWA[v.status] : 'AKTIF';
    if (status !== 'AKTIF') {
      hasil.push({ id: a.id, kelasId: a.kelasId, status, noUrut: a.noUrut });
      continue;
    }
    const kelasId = v?.kelasBaruId ?? a.kelasId;
    if (berubah.has(kelasId)) isi.set(kelasId, [...(isi.get(kelasId) ?? []), a]);
  }
  for (const [kelasId, anggota] of isi) {
    anggota.sort((a, b) => a.nama.localeCompare(b.nama, 'id') || a.nis.localeCompare(b.nis));
    anggota.forEach((a, i) => hasil.push({ id: a.id, kelasId, status: 'AKTIF', noUrut: i + 1 }));
  }
  return hasil;
}
