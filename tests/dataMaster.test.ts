import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { GalatApi } from '../src/lib/galatApi';
import {
  aktifDariInput,
  idDariUrl,
  normalGrup,
  normalGuru,
  normalKelas,
  normalMapel,
  normalPenugasan,
  normalPeriode,
  normalSiswa,
  objekBody,
  tanggalLahirDalamRentang,
  tanggalLahirDariInput,
  teksPenugasan,
  terjemahkanGalatPrisma,
} from '../src/lib/dataMaster';

/** Galat yang dilempar fungsi; gagal bila fungsi tidak melempar apa pun. */
function galatDari(fn: () => unknown) {
  try {
    fn();
  } catch (e) {
    return e;
  }
  throw new Error('Fungsi seharusnya melempar galat.');
}

const SISWA_VALID = { nis: '2024001', nisn: '', nama: '  Budi   Santoso ', tglLahir: '2008-03-01', jk: 'L', noUrut: '5', kelasId: 3 };
const KELAS_VALID = { nama: 'XI IPA 1', tingkat: 'XI', jurusan: 'ipa', nomor: 1, grupId: 2 };
const GALAT_UNIK = { nis: 'NIS sudah dipakai siswa lain.', nisn: 'NISN sudah dipakai siswa lain.' };

function galatPrisma(code: string, meta?: Record<string, unknown>) {
  return new Prisma.PrismaClientKnownRequestError('galat uji', { code, clientVersion: 'uji', meta });
}

describe('tanggalLahirDariInput (SISWA-02)', () => {
  it('menerima YYYY-MM-DD dan YYYYMMDD, lalu menyimpan YYYYMMDD', () => {
    expect(tanggalLahirDariInput('2010-05-17')).toBe('20100517');
    expect(tanggalLahirDariInput('20100517')).toBe('20100517');
  });

  it('29 Februari pada tahun kabisat diterima', () => {
    expect(tanggalLahirDariInput('2008-02-29')).toBe('20080229');
  });

  it.each(['2010-02-30', '20100231', '2010-13-01', '2010-00-10', '2009-02-29', '1949-12-31', '2026-01-01', '2010/05/17', '2010-5-17', '2010-0517', '', '1 0'])(
    'nilai %s ditolak',
    (nilai) => {
      expect(galatDari(() => tanggalLahirDariInput(nilai))).toMatchObject({ status: 400 });
    },
  );
});

describe('normalSiswa (DATA-01)', () => {
  it('merapikan spasi nama, mengubah tanggal lahir, dan mengisi default', () => {
    expect(normalSiswa(SISWA_VALID)).toEqual({
      nis: '2024001',
      nisn: null,
      nama: 'Budi Santoso',
      tglLahir: '20080301',
      jk: 'L',
      noUrut: 5,
      kelasId: 3,
      status: 'AKTIF',
    });
  });

  it('NISN 10 digit disimpan, dan status PINDAH diterima', () => {
    const hasil = normalSiswa({ ...SISWA_VALID, nisn: '0012345678', status: 'PINDAH' });
    expect(hasil.nisn).toBe('0012345678');
    expect(hasil.status).toBe('PINDAH');
  });

  it.each([
    { nis: 'AB' },
    { nis: 'A 12' },
    { nis: 'A'.repeat(21) },
    { nis: 'NIS/01' },
    { nisn: '12345' },
    { nisn: '12345678901' },
    { jk: 'X' },
    { nama: 'A' },
    { nama: 'A'.repeat(101) },
    { noUrut: 0 },
    { noUrut: 1000 },
    { noUrut: 'abc' },
    { noUrut: 5.5 },
    { kelasId: 0 },
    { kelasId: undefined },
    { status: 'NONAKTIF' },
    { tglLahir: '2010-02-30' },
  ])('isian tidak valid %j ditolak', (ubahan) => {
    expect(galatDari(() => normalSiswa({ ...SISWA_VALID, ...ubahan }))).toMatchObject({ status: 400 });
  });
});

describe('normalKelas (DATA-01)', () => {
  it('jurusan dijadikan huruf besar dan tingkat dibaca dari daftar', () => {
    expect(normalKelas(KELAS_VALID)).toEqual({ nama: 'XI IPA 1', tingkat: 'XI', jurusan: 'IPA', nomor: 1, grupId: 2 });
  });

  it.each([
    { nama: 'X' },
    { tingkat: 'XIII' },
    { tingkat: 'xi' },
    { jurusan: 'I' },
    { jurusan: 'J'.repeat(21) },
    { nomor: 0 },
    { nomor: 100 },
    { grupId: 0 },
    { grupId: undefined },
  ])('isian tidak valid %j ditolak', (ubahan) => {
    expect(galatDari(() => normalKelas({ ...KELAS_VALID, ...ubahan }))).toMatchObject({ status: 400 });
  });
});

describe('normalGrup (DATA-01)', () => {
  it('nama dirapikan', () => {
    expect(normalGrup({ nama: '  Angkatan   XI ' })).toEqual({ nama: 'Angkatan XI' });
  });

  it.each([{ nama: 'A' }, { nama: 'A'.repeat(51) }, { nama: undefined }])('nama tidak valid %j ditolak', (isian) => {
    expect(galatDari(() => normalGrup(isian))).toMatchObject({ status: 400 });
  });
});

describe('idDariUrl dan objekBody', () => {
  it('id bilangan bulat positif diterima', () => {
    expect(idDariUrl('1')).toBe(1);
    expect(idDariUrl('2147483647')).toBe(2147483647);
  });

  it.each(['0', '00', '-1', '1.5', 'abc', '', '2147483648'])('id %s dibalas 404', (teks) => {
    expect(galatDari(() => idDariUrl(teks))).toMatchObject({ status: 404 });
  });

  it('body harus objek JSON', () => {
    expect(objekBody({ a: 1 })).toEqual({ a: 1 });
    for (const nilai of [null, undefined, [], 'teks', 5]) {
      expect(galatDari(() => objekBody(nilai))).toBeInstanceOf(GalatApi);
    }
  });
});

describe('terjemahkanGalatPrisma', () => {
  it('P2002 pada NIS menyebut NIS', () => {
    expect(terjemahkanGalatPrisma(galatPrisma('P2002', { target: ['nis'] }), GALAT_UNIK)).toMatchObject({ status: 409, pesan: 'NIS sudah dipakai siswa lain.' });
  });

  it('P2002 pada NISN menyebut NISN, walau namanya mengandung "nis"', () => {
    expect(terjemahkanGalatPrisma(galatPrisma('P2002', { target: ['nisn'] }), GALAT_UNIK)).toMatchObject({ status: 409, pesan: 'NISN sudah dipakai siswa lain.' });
  });

  it('nama constraint juga dikenali', () => {
    expect(terjemahkanGalatPrisma(galatPrisma('P2002', { target: 'Siswa_nisn_key' }), GALAT_UNIK)).toMatchObject({ pesan: 'NISN sudah dipakai siswa lain.' });
    expect(terjemahkanGalatPrisma(galatPrisma('P2002', { target: 'Siswa_nis_key' }), GALAT_UNIK)).toMatchObject({ pesan: 'NIS sudah dipakai siswa lain.' });
  });

  it('P2002 pada kolom yang tidak dikenali memakai pesan umum', () => {
    expect(terjemahkanGalatPrisma(galatPrisma('P2002', { target: ['xyz'] }), GALAT_UNIK)).toMatchObject({ status: 409, pesan: 'Data sudah dipakai data lain.' });
  });

  it('P2003 memakai pesan data masih dipakai bila diberikan', () => {
    expect(terjemahkanGalatPrisma(galatPrisma('P2003'), {}, 'Masih dipakai.')).toMatchObject({ status: 409, pesan: 'Masih dipakai.' });
  });

  it('P2003 tanpa pesan dan galat lain dikembalikan apa adanya', () => {
    const p2003 = galatPrisma('P2003');
    const biasa = new Error('lain');
    expect(terjemahkanGalatPrisma(p2003, {})).toBe(p2003);
    expect(terjemahkanGalatPrisma(biasa, GALAT_UNIK)).toBe(biasa);
  });
});

const GURU_VALID = { nomorInduk: '198503102010011001', jenisNomor: 'NUPTK', nama: '  Dr.  Ahmad Fauzi, M.Pd. ', tglLahir: '1985-03-10' };

describe('tanggalLahirDalamRentang (DATA-02)', () => {
  it('batas bawah dan atas rentang diterima', () => {
    expect(tanggalLahirDalamRentang('1940-01-01', 1940, 2008)).toBe('19400101');
    expect(tanggalLahirDalamRentang('20081231', 1940, 2008)).toBe('20081231');
  });

  it.each(['1939-12-31', '2009-01-01'])('tanggal %s di luar rentang guru ditolak dengan pesan rentang itu', (nilai) => {
    expect(galatDari(() => tanggalLahirDalamRentang(nilai, 1940, 2008))).toMatchObject({
      status: 400,
      pesan: 'Tanggal lahir tidak valid. Pilih tanggal yang benar (tahun 1940–2008).',
    });
  });
});

describe('normalGuru (DATA-02)', () => {
  it('nama dirapikan, tanggal lahir dibentuk ulang, dan password tidak ikut dibentuk di sini', () => {
    expect(normalGuru(GURU_VALID)).toEqual({ nomorInduk: '198503102010011001', jenisNomor: 'NUPTK', nama: 'Dr. Ahmad Fauzi, M.Pd.', tglLahir: '19850310' });
  });

  it('keempat jenis nomor diterima', () => {
    for (const jenisNomor of ['NUPTK', 'NRG', 'NPK', 'INTERNAL']) {
      expect(normalGuru({ ...GURU_VALID, jenisNomor }).jenisNomor).toBe(jenisNomor);
    }
  });

  it.each([
    { nomorInduk: '123' },
    { nomorInduk: '1234567890123456789012' },
    { nomorInduk: 'G-001' },
    { nomorInduk: '1234 5678' },
    { nomorInduk: '' },
    { jenisNomor: 'NIP' },
    { jenisNomor: 'nuptk' },
    { nama: 'A' },
    { nama: 'A'.repeat(101) },
    { tglLahir: '1939-12-31' },
    { tglLahir: '2009-01-01' },
    { tglLahir: '1985-02-30' },
  ])('isian tidak valid %j ditolak', (ubahan) => {
    expect(galatDari(() => normalGuru({ ...GURU_VALID, ...ubahan }))).toMatchObject({ status: 400 });
  });
});

describe('normalMapel (DATA-02)', () => {
  it('nama dirapikan', () => {
    expect(normalMapel({ nama: '  Bahasa   Inggris ' })).toEqual({ nama: 'Bahasa Inggris' });
  });

  it.each([{ nama: 'M' }, { nama: 'M'.repeat(61) }, { nama: undefined }])('nama tidak valid %j ditolak', (isian) => {
    expect(galatDari(() => normalMapel(isian))).toMatchObject({ status: 400 });
  });
});

describe('normalPenugasan dan teksPenugasan (DATA-02)', () => {
  it('id dari form (teks) dibaca sebagai bilangan', () => {
    expect(normalPenugasan({ guruId: '4', mapelId: 2, kelasId: '7' })).toEqual({ guruId: 4, mapelId: 2, kelasId: 7 });
  });

  it.each([{ guruId: 0 }, { mapelId: '' }, { kelasId: undefined }, { guruId: 1.5 }, { mapelId: 'abc' }])('isian tidak valid %j ditolak', (ubahan) => {
    expect(galatDari(() => normalPenugasan({ guruId: 1, mapelId: 1, kelasId: 1, ...ubahan }))).toMatchObject({ status: 400 });
  });

  it('teks penugasan untuk log menyebut guru, mapel, dan kelas', () => {
    expect(teksPenugasan('Budi Santoso', 'Matematika', 'XI IPA 1')).toBe('Budi Santoso: Matematika XI IPA 1');
  });
});

describe('normalPeriode (P3-04)', () => {
  const VALID = { tahunAjaran: ' 2026/2027 ', semester: 'GANJIL', mulai: '2026-07-01', selesai: '2026-12-31' };

  it('isian valid dirapikan; periode satu hari boleh', () => {
    expect(normalPeriode(VALID)).toEqual({ tahunAjaran: '2026/2027', semester: 'GANJIL', mulai: '2026-07-01', selesai: '2026-12-31' });
    expect(normalPeriode({ ...VALID, selesai: '2026-07-01' }).selesai).toBe('2026-07-01');
  });

  it.each([
    { tahunAjaran: '2026' },
    { tahunAjaran: '2026/2026' },
    { tahunAjaran: '2026/2028' },
    { tahunAjaran: '2026-2027' },
    { tahunAjaran: undefined },
    { semester: 'Ganjil' },
    { semester: undefined },
    { mulai: '2026-02-30' },
    { mulai: '2026-7-1' },
    { mulai: '0202-07-01' },
    { selesai: '2026-13-01' },
    { selesai: undefined },
    { selesai: '2026-06-30' },
    { mulai: '2025-12-31' },
    { selesai: '2028-01-01' },
    { tahunAjaran: '2027/2028' },
  ])('isian tidak valid %j ditolak', (ubahan) => {
    expect(galatDari(() => normalPeriode({ ...VALID, ...ubahan }))).toMatchObject({ status: 400 });
  });

  it('tanggal harus di dalam kedua tahun pada tahun ajarannya; ujungnya boleh', () => {
    expect(normalPeriode({ ...VALID, mulai: '2026-01-01', selesai: '2027-12-31' })).toMatchObject({ mulai: '2026-01-01', selesai: '2027-12-31' });
    expect(galatDari(() => normalPeriode({ ...VALID, selesai: '2028-01-01' }))).toMatchObject({ pesan: 'Tanggal periode 2026/2027 harus di dalam tahun 2026 atau 2027.' });
  });
});

describe('aktifDariInput (DATA-02)', () => {
  it('tanpa isian status lama dipertahankan, dan boolean diterima', () => {
    expect(aktifDariInput(undefined)).toBeUndefined();
    expect(aktifDariInput(true)).toBe(true);
    expect(aktifDariInput(false)).toBe(false);
  });

  it.each(['false', 0, null, 'true'])('nilai %j bukan boolean ditolak', (nilai) => {
    expect(galatDari(() => aktifDariInput(nilai))).toMatchObject({ status: 400 });
  });
});

describe('terjemahkanGalatPrisma untuk guru dan penugasan (DATA-02)', () => {
  it('kunci camelCase cocok dengan nama constraint (nomorInduk)', () => {
    expect(terjemahkanGalatPrisma(galatPrisma('P2002', { target: 'Guru_nomorInduk_key' }), { nomorInduk: 'Nomor induk sudah dipakai guru lain.' })).toMatchObject({
      status: 409,
      pesan: 'Nomor induk sudah dipakai guru lain.',
    });
  });

  it('penugasan ganda menyebut penugasan sudah ada, baik target berupa nama constraint maupun daftar kolom', () => {
    const pesanUnik = { guruId: 'Penugasan ini sudah ada.' };
    expect(terjemahkanGalatPrisma(galatPrisma('P2002', { target: 'Penugasan_guruId_mapelId_kelasId_key' }), pesanUnik)).toMatchObject({ status: 409, pesan: 'Penugasan ini sudah ada.' });
    expect(terjemahkanGalatPrisma(galatPrisma('P2002', { target: ['guruId', 'mapelId', 'kelasId'] }), pesanUnik)).toMatchObject({ pesan: 'Penugasan ini sudah ada.' });
  });
});
