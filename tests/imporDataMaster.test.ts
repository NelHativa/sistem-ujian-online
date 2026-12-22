import { describe, expect, it } from 'vitest';
import { GalatApi } from '../src/lib/galatApi';
import {
  BATAS_BARIS_IMPOR,
  barisTerisi,
  headerCocok,
  jenisImporDari,
  KOLOM_IMPOR,
  kumpulkanNilai,
  nilaiSel,
  periksaBarisGuru,
  periksaBarisSiswa,
  tanggalUntukNormal,
  terlampauiBatasBaris,
  type KonteksGuru,
  type KonteksSiswa,
} from '../src/lib/imporDataMaster';

/** Galat yang dilempar fungsi; gagal bila fungsi tidak melempar apa pun. */
function galatDari(fn: () => unknown) {
  try {
    fn();
  } catch (e) {
    return e;
  }
  throw new Error('Fungsi seharusnya melempar galat.');
}

const KONTEKS_SISWA: KonteksSiswa = {
  kelasPerNama: new Map([
    ['XI IPA 1', { id: 1, dalamCakupan: true }],
    ['XI IPS 1', { id: 2, dalamCakupan: false }],
  ]),
  nisAda: new Set(['2019001']),
  nisnAda: new Set(['0099999999']),
};

const KONTEKS_GURU: KonteksGuru = { nomorIndukAda: new Set(['198001012005011001']) };

const DASAR_SISWA: Record<string, string> = { NIS: '2024001', NISN: '', Nama: 'Budi Santoso', 'Tanggal Lahir': '17/05/2010', 'L/P': 'L', 'No Urut': '5', Kelas: 'XI IPA 1' };
const DASAR_GURU: Record<string, string> = { 'Nomor Induk': '198503102010011001', 'Jenis Nomor': 'NUPTK', Nama: 'Dr. Ahmad Fauzi, M.Pd.', 'Tanggal Lahir': '10/03/1985' };

/** Satu baris berkas siswa dalam urutan kolom templat. `ubah` menimpa kolom tertentu. */
function barisSiswa(ubah: Record<string, string> = {}): string[] {
  const isi = { ...DASAR_SISWA, ...ubah };
  return KOLOM_IMPOR.siswa.map((k) => isi[k.nama]);
}

function barisGuru(ubah: Record<string, string> = {}): string[] {
  const isi = { ...DASAR_GURU, ...ubah };
  return KOLOM_IMPOR.guru.map((k) => isi[k.nama]);
}

const KOSONG_SISWA = KOLOM_IMPOR.siswa.map(() => '');

describe('nilaiSel', () => {
  it('angka NIS dibaca tanpa ".0" dan spasi di sekitarnya dibuang', () => {
    expect(nilaiSel(2024001)).toBe('2024001');
    expect(nilaiSel(2024001.0)).toBe('2024001');
    expect(nilaiSel('  2024001 ')).toBe('2024001');
  });

  it('tanggal dibaca dengan getter UTC, jadi tengah malam UTC tetap tanggal yang sama', () => {
    expect(nilaiSel(new Date(Date.UTC(2010, 4, 17)))).toBe('2010-05-17');
    expect(nilaiSel(new Date(Date.UTC(2010, 4, 17, 23, 59)))).toBe('2010-05-17');
  });

  it('sel kosong dan tanggal tidak valid menjadi teks kosong', () => {
    expect(nilaiSel(null)).toBe('');
    expect(nilaiSel(undefined)).toBe('');
    expect(nilaiSel(new Date('tidak valid'))).toBe('');
    expect(nilaiSel(Number.NaN)).toBe('');
  });

  it('galat rumus dan rumus tanpa hasil tetap berupa teks, bukan dibaca kosong', () => {
    expect(nilaiSel({ error: '#N/A' })).toBe('#N/A');
    expect(nilaiSel({ formula: 'VLOOKUP(A2,X:Y,2,0)', result: { error: '#N/A' } })).toBe('#N/A');
    expect(nilaiSel({ formula: 'A1', result: undefined })).toBe('=A1');
    expect(nilaiSel({ formula: 'A1' })).toBe('=A1');
    expect(nilaiSel({ sharedFormula: 'B2' })).toBe('=B2');
    expect(nilaiSel({ formula: 'A1', result: 0 })).toBe('0');
  });

  it('rich text, formula, dan hyperlink diambil teksnya', () => {
    expect(nilaiSel({ richText: [{ text: '20' }, { text: '24001' }] })).toBe('2024001');
    expect(nilaiSel({ formula: 'A1&B1', result: 2024001 })).toBe('2024001');
    expect(nilaiSel({ text: 'Budi', hyperlink: 'https://contoh.test' })).toBe('Budi');
  });
});

describe('tanggalUntukNormal', () => {
  it.each([
    ['17/05/2010', '2010-05-17'],
    ['5/3/2010', '2010-03-05'],
    ['17-05-2010', '2010-05-17'],
    ['2010-05-17', '2010-05-17'],
    ['20100517', '20100517'],
  ])('%s menjadi %s', (asal, hasil) => {
    expect(tanggalUntukNormal(asal)).toBe(hasil);
  });

  it('tanggal DD/MM/YYYY diterima oleh periksa siswa dan disimpan sebagai YYYYMMDD', () => {
    const hasil = periksaBarisSiswa([barisSiswa({ 'Tanggal Lahir': '5/3/2010' })], KONTEKS_SISWA);
    expect(hasil.galat).toEqual([]);
    expect(hasil.valid[0]?.data.tglLahir).toBe('20100305');
  });
});

describe('jenisImporDari dan headerCocok', () => {
  it('jenis siswa dan guru diterima, selain itu ditolak', () => {
    expect(jenisImporDari('siswa')).toBe('siswa');
    expect(jenisImporDari('guru')).toBe('guru');
    expect(galatDari(() => jenisImporDari('admin'))).toMatchObject({ status: 400 });
  });

  it('header harus memuat kolom templat sesuai urutannya', () => {
    const header = KOLOM_IMPOR.siswa.map((k) => k.nama);
    expect(headerCocok(header, 'siswa')).toBe(true);
    expect(headerCocok([...header, 'Catatan'], 'siswa')).toBe(true);
    expect(headerCocok(['NIS', 'NISN', 'Nama', 'Tanggal Lahir', 'L/P', 'No. Urut', 'Kelas'], 'siswa')).toBe(false);
    expect(headerCocok([...header].reverse(), 'siswa')).toBe(false);
    expect(headerCocok([], 'guru')).toBe(false);
  });
});

describe('periksaBarisSiswa', () => {
  it('baris valid menjadi data siswa lengkap dengan nilai mentah untuk pratinjau', () => {
    const baris = barisSiswa({ NISN: '0012345678', 'L/P': 'l' });
    const hasil = periksaBarisSiswa([baris], KONTEKS_SISWA);
    expect(hasil.galat).toEqual([]);
    expect(hasil.valid).toEqual([
      {
        baris: 2,
        nilai: baris,
        data: { nis: '2024001', nisn: '0012345678', nama: 'Budi Santoso', tglLahir: '20100517', jk: 'L', noUrut: 5, kelasId: 1, status: 'AKTIF' },
      },
    ]);
  });

  it('nomor baris di Excel dihitung dari baris 2, karena header ada di baris 1', () => {
    const hasil = periksaBarisSiswa([barisSiswa(), barisSiswa({ NIS: '2024002', 'L/P': 'X' })], KONTEKS_SISWA);
    expect(hasil.galat).toEqual([{ baris: 3, pesan: 'Jenis kelamin harus L atau P.' }]);
    expect(hasil.valid.map((v) => v.baris)).toEqual([2]);
  });

  it('baris kosong dilewati tanpa mengubah nomor baris lain', () => {
    const hasil = periksaBarisSiswa([barisSiswa(), KOSONG_SISWA, barisSiswa({ NIS: '2024002' })], KONTEKS_SISWA);
    expect(hasil.galat).toEqual([]);
    expect(hasil.valid.map((v) => v.baris)).toEqual([2, 4]);
  });

  it('NIS ganda di dalam file menunjuk baris pertamanya', () => {
    const hasil = periksaBarisSiswa([barisSiswa(), barisSiswa({ Nama: 'Ani Lestari' })], KONTEKS_SISWA);
    expect(hasil.galat).toEqual([{ baris: 3, pesan: 'NIS sama dengan baris 2 di file ini.' }]);
  });

  it('NISN ganda di dalam file ditolak, walau NIS-nya berbeda', () => {
    const hasil = periksaBarisSiswa([barisSiswa({ NISN: '0012345678' }), barisSiswa({ NIS: '2024002', NISN: '0012345678' })], KONTEKS_SISWA);
    expect(hasil.galat).toEqual([{ baris: 3, pesan: 'NISN sama dengan baris 2 di file ini.' }]);
  });

  it('NIS dan NISN yang sudah ada di database ditolak', () => {
    const hasil = periksaBarisSiswa([barisSiswa({ NIS: '2019001' }), barisSiswa({ NIS: '2024003', NISN: '0099999999' })], KONTEKS_SISWA);
    expect(hasil.galat).toEqual([
      { baris: 2, pesan: 'NIS sudah dipakai siswa lain.' },
      { baris: 3, pesan: 'NISN sudah dipakai siswa lain.' },
    ]);
  });

  it('kelas yang tidak dikenal, kelas di luar cakupan, dan kelas kosong ditolak dengan pesan masing-masing', () => {
    const hasil = periksaBarisSiswa(
      [barisSiswa({ NIS: '2024004', Kelas: 'XII IPA 9' }), barisSiswa({ NIS: '2024005', Kelas: 'XI IPS 1' }), barisSiswa({ NIS: '2024006', Kelas: '' })],
      KONTEKS_SISWA,
    );
    expect(hasil.galat).toEqual([
      { baris: 2, pesan: 'Kelas "XII IPA 9" tidak dikenal. Tulis nama kelas persis seperti di menu Kelas.' },
      { baris: 3, pesan: 'Kelas XI IPS 1 di luar grup Anda.' },
      { baris: 4, pesan: 'Kelas belum diisi.' },
    ]);
  });

  it('baris yang gagal tidak ikut memakai NIS-nya, jadi baris berikutnya dengan NIS sama tetap valid', () => {
    const hasil = periksaBarisSiswa([barisSiswa({ NIS: '2024009', Kelas: 'XI IPS 1' }), barisSiswa({ NIS: '2024009' })], KONTEKS_SISWA);
    expect(hasil.galat.map((g) => g.baris)).toEqual([2]);
    expect(hasil.valid.map((v) => v.baris)).toEqual([3]);
  });
});

describe('periksaBarisGuru', () => {
  it('baris valid: jenis nomor dibesarkan, tanggal DD/MM/YYYY dibaca, dan nilai mentah disimpan', () => {
    const baris = barisGuru({ 'Jenis Nomor': 'nuptk' });
    const hasil = periksaBarisGuru([baris], KONTEKS_GURU);
    expect(hasil.galat).toEqual([]);
    expect(hasil.valid[0]).toEqual({
      baris: 2,
      nilai: baris,
      data: { nomorInduk: '198503102010011001', jenisNomor: 'NUPTK', nama: 'Dr. Ahmad Fauzi, M.Pd.', tglLahir: '19850310' },
    });
  });

  it('nomor induk yang sudah ada di database ditolak', () => {
    const hasil = periksaBarisGuru([barisGuru({ 'Nomor Induk': '198001012005011001' })], KONTEKS_GURU);
    expect(hasil.galat).toEqual([{ baris: 2, pesan: 'Nomor induk sudah dipakai guru lain.' }]);
  });

  it('nomor induk ganda di dalam file menunjuk baris pertamanya', () => {
    const hasil = periksaBarisGuru([barisGuru(), ['', '', '', ''], barisGuru({ Nama: 'Siti Aminah' })], KONTEKS_GURU);
    expect(hasil.galat).toEqual([{ baris: 4, pesan: 'Nomor induk sama dengan baris 2 di file ini.' }]);
  });

  it('jenis nomor yang tidak dikenal dan tanggal di luar rentang guru ditolak', () => {
    const hasil = periksaBarisGuru([barisGuru({ 'Jenis Nomor': 'NIP' }), barisGuru({ 'Nomor Induk': '2001', 'Tanggal Lahir': '01/01/2009' })], KONTEKS_GURU);
    expect(hasil.galat.map((g) => g.baris)).toEqual([2, 3]);
    expect(hasil.galat[0]?.pesan).toBe('Jenis nomor harus NUPTK, NRG, NPK, atau INTERNAL.');
    expect(hasil.galat[1]?.pesan).toBe('Tanggal lahir tidak valid. Pilih tanggal yang benar (tahun 1940–2008).');
  });
});

describe('galat rumus di berkas impor', () => {
  it.each(['#N/A', '#REF!', '#VALUE!', '#NAME?', '#DIV/0!', '=A1'])('baris dengan %s ditolak di kolom mana pun, termasuk Nama dan NISN yang opsional', (isi) => {
    for (const kolom of ['Nama', 'NISN', 'No Urut']) {
      expect(periksaBarisSiswa([barisSiswa({ [kolom]: isi })], KONTEKS_SISWA)).toEqual({ valid: [], galat: [{ baris: 2, pesan: `Kolom ${kolom} berisi rumus yang gagal (${isi}). Ganti dengan isian biasa.` }] });
    }
    expect(periksaBarisGuru([barisGuru({ Nama: isi })], KONTEKS_GURU).galat).toHaveLength(1);
  });
});

describe('kumpulkanNilai dan batas baris', () => {
  it('kumpulkanNilai hanya mengambil nilai kolom yang tidak kosong', () => {
    const baris = [barisSiswa({ NISN: '0012345678' }), barisSiswa({ NIS: '2024002' }), KOSONG_SISWA];
    expect(kumpulkanNilai(baris, 'siswa', 'NISN')).toEqual(['0012345678']);
    expect(kumpulkanNilai(baris, 'siswa', 'NIS')).toEqual(['2024001', '2024002']);
  });

  it('baris kosong tidak dihitung dalam batas 1000 baris', () => {
    expect(BATAS_BARIS_IMPOR).toBe(1000);
    const terisi = Array.from({ length: BATAS_BARIS_IMPOR }, () => barisSiswa());
    const kosong = Array.from({ length: 200 }, () => KOSONG_SISWA);
    expect(barisTerisi([...terisi, ...kosong])).toHaveLength(BATAS_BARIS_IMPOR);
    expect(terlampauiBatasBaris([...terisi, ...kosong])).toBe(false);
    expect(terlampauiBatasBaris([...terisi, barisSiswa()])).toBe(true);
  });
});
