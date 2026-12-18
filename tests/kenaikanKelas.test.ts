import { describe, expect, it } from 'vitest';
import {
  headerKenaikanCocok,
  KOLOM_KENAIKAN,
  periksaKenaikan,
  ringkasKenaikan,
  susunPembaruan,
  type KelasKenaikan,
  type KonteksKenaikan,
  type SiswaKenaikan,
} from '../src/lib/kenaikanKelas';

const X1 = { id: 1, nama: 'X 1', tingkat: 'X' };
const XI1 = { id: 2, nama: 'XI IPA 1', tingkat: 'XI' };
const XI2 = { id: 3, nama: 'XI IPA 2', tingkat: 'XI' };
const XII1 = { id: 4, nama: 'XII IPA 1', tingkat: 'XII' };
const KELAS: KelasKenaikan[] = [X1, XI1, XI2, XII1];

const siswa = (id: number, kelas: KelasKenaikan, o: Partial<SiswaKenaikan> = {}): SiswaKenaikan => ({
  id, nis: `00${id}`, nisn: `000000000${id}`, nama: `Siswa ${id}`, status: 'AKTIF', kelasId: kelas.id, ...o,
});
const DI_X = siswa(1, X1);
const DI_XI = siswa(2, XI1);
const DI_XII = siswa(3, XII1);
const TANPA_NISN = siswa(4, X1, { nisn: null });
const SUDAH_LULUS = siswa(5, XII1, { status: 'LULUS' });
const SEDANG_UJIAN = siswa(6, X1);

const konteks: KonteksKenaikan = { siswa: [DI_X, DI_XI, DI_XII, TANPA_NISN, SUDAH_LULUS, SEDANG_UJIAN], kelas: KELAS, pesertaTerbuka: new Set([6]) };
const baris = (s: SiswaKenaikan, status: string, kelasBaru = '', o: { nisn?: string; nama?: string; kelasLama?: string } = {}) => [
  s.nis, o.nisn ?? s.nisn ?? '', o.nama ?? s.nama, o.kelasLama ?? KELAS.find((k) => k.id === s.kelasId)!.nama, status, kelasBaru,
];
const satu = (b: string[]) => periksaKenaikan([b], konteks);
const pesan = (b: string[]) => satu(b).galat.map((g) => g.pesan).join('|');

describe('aturan satu baris kenaikan kelas', () => {
  it('menerima semua bentuk yang sah', () => {
    const sah: [string[], number, string][] = [
      [baris(DI_X, 'Naik kelas', 'XI IPA 1'), XI1.id, 'NAIK'],
      [baris(DI_XI, 'Naik kelas', 'XII IPA 1'), XII1.id, 'NAIK'],
      [baris(DI_XI, 'Tinggal kelas'), XI1.id, 'TINGGAL'],
      [baris(DI_XI, 'Tinggal kelas', 'XI IPA 1'), XI1.id, 'TINGGAL'],
      [baris(DI_XI, 'Tinggal kelas', 'XI IPA 2'), XI2.id, 'TINGGAL'],
      [baris(DI_XII, 'Tinggal kelas'), XII1.id, 'TINGGAL'],
      [baris(DI_XII, 'Lulus'), XII1.id, 'LULUS'],
      [baris(DI_X, 'Pindah'), X1.id, 'PINDAH'],
      [baris(DI_XI, 'Keluar'), XI1.id, 'KELUAR'],
      [baris(TANPA_NISN, 'Naik kelas', 'XI IPA 1'), XI1.id, 'NAIK'],
      [baris(DI_X, ' naik KELAS ', ' XI IPA 1 '), XI1.id, 'NAIK'],
      [baris(DI_X, 'Pindah', '', { nama: ' SISWA \u00a0 1 ' }), X1.id, 'PINDAH'],
    ];
    for (const [b, kelasBaruId, status] of sah) {
      expect(satu(b)).toMatchObject({ galat: [], valid: [{ baris: 2, status, kelasBaruId }] });
    }
  });

  it.each<[string, string[], RegExp]>([
    ['NIS kosong', ['', '', 'Siswa 1', 'X 1', 'Pindah', ''], /NIS belum diisi/],
    ['NIS tidak dikenal', ['1', '', 'Siswa 1', 'X 1', 'Pindah', ''], /NIS "1" tidak ditemukan/],
    ['NIS kehilangan nol di depan', ['1', '', 'Siswa 1', 'X 1', 'Pindah', ''], /nol di depan/],
    ['NISN kehilangan nol di depan', baris(DI_X, 'Pindah', '', { nisn: '1' }), /nol di depan/],
    ['nama milik siswa lain (kolom terurut sebagian)', baris(DI_X, 'Pindah', '', { nama: 'Siswa 2' }), /Nama "Siswa 2" tidak cocok.*Siswa 1/],
    ['nama kosong', baris(DI_X, 'Pindah', '', { nama: '' }), /Nama "" tidak cocok/],
    ['galat rumus di Status siswa', baris(DI_X, '#N/A'), /Kolom Status siswa berisi rumus yang gagal \(#N\/A\)/],
    ['galat rumus di Kelas baru yang opsional', baris(DI_XI, 'Tinggal kelas', '=G2'), /Kolom Kelas baru berisi rumus/],
    ['baris yang hanya berisi galat rumus', ['', '', '', '', '#REF!', ''], /rumus yang gagal/],
    ['NISN berbeda', baris(DI_X, 'Pindah', '', { nisn: '9' }), /NISN tidak cocok/],
    ['NISN kosong padahal tercatat', baris(DI_X, 'Pindah', '', { nisn: '' }), /NISN tidak cocok/],
    ['NISN terisi padahal tidak tercatat', baris(TANPA_NISN, 'Pindah', '', { nisn: '1' }), /NISN tidak cocok/],
    ['siswa tidak aktif', baris(SUDAH_LULUS, 'Lulus'), /tidak lagi berstatus Aktif/],
    ['kelas lama berbeda', baris(DI_X, 'Pindah', '', { kelasLama: 'XI IPA 1' }), /templat terbaru/],
    ['status kosong', baris(DI_X, ''), /Status siswa belum diisi/],
    ['status tidak dikenal', baris(DI_X, 'Naik'), /Status siswa "Naik" tidak dikenal/],
    ['naik tanpa kelas baru', baris(DI_X, 'Naik kelas'), /Kelas baru wajib diisi/],
    ['naik ke kelas yang tidak ada', baris(DI_X, 'Naik kelas', 'XI IPS 9'), /Kelas baru "XI IPS 9" tidak dikenal/],
    ['naik ke kelas setingkat', baris(DI_XI, 'Naik kelas', 'XI IPA 2'), /harus tingkat XII/],
    ['naik dua tingkat', baris(DI_X, 'Naik kelas', 'XII IPA 1'), /harus tingkat XI\./],
    ['naik ke tingkat lebih rendah', baris(DI_XI, 'Naik kelas', 'X 1'), /harus tingkat XII/],
    ['kelas XII naik', baris(DI_XII, 'Naik kelas', 'XII IPA 1'), /Kelas XII tidak bisa naik/],
    ['tinggal di tingkat lain', baris(DI_X, 'Tinggal kelas', 'XI IPA 1'), /setingkat/],
    ['lulus dari kelas XI', baris(DI_XI, 'Lulus'), /Lulus hanya untuk siswa kelas XII/],
    ['lulus dengan kelas baru', baris(DI_XII, 'Lulus', 'XII IPA 1'), /Kelas baru harus kosong/],
    ['pindah dengan kelas baru', baris(DI_X, 'Pindah', 'X 1'), /Kelas baru harus kosong/],
    ['keluar dengan kelas baru', baris(DI_X, 'Keluar', 'X 1'), /Kelas baru harus kosong/],
    ['masih peserta sesi terbuka', baris(SEDANG_UJIAN, 'Naik kelas', 'XI IPA 1'), /belum ditutup/],
  ])('menolak: %s', (_nama, b, pola) => {
    expect(pesan(b)).toMatch(pola);
    expect(satu(b).valid).toEqual([]);
  });

  it('siswa ganda ditolak dengan menyebut baris pertamanya, walau baris pertama itu bergalat', () => {
    expect(periksaKenaikan([baris(DI_X, 'Pindah'), baris(DI_X, 'Keluar')], konteks).galat).toEqual([{ baris: 3, pesan: 'NIS 001 sama dengan baris 2 di file ini.' }]);
    expect(periksaKenaikan([baris(DI_X, ''), baris(DI_X, 'Keluar')], konteks).galat.map((g) => g.baris)).toEqual([2, 3]);
  });

  it('baris kosong dilewati tanpa menggeser nomor baris Excel', () => {
    const h = periksaKenaikan([baris(DI_X, 'Pindah'), ['', '', '', '', '', ''], baris(DI_XI, '')], konteks);
    expect(h.valid.map((v) => v.baris)).toEqual([2]);
    expect(h.galat.map((g) => g.baris)).toEqual([4]);
  });
});

describe('ringkasan dan header', () => {
  it('menghitung per status dan perpindahan per kelas', () => {
    const { valid } = periksaKenaikan([baris(DI_X, 'Naik kelas', 'XI IPA 1'), baris(TANPA_NISN, 'Naik kelas', 'XI IPA 1'), baris(DI_XI, 'Tinggal kelas'), baris(DI_XII, 'Lulus')], konteks);
    expect(ringkasKenaikan(valid, KELAS)).toEqual({
      perStatus: { NAIK: 2, TINGGAL: 1, LULUS: 1, PINDAH: 0, KELUAR: 0 },
      perpindahan: [
        { dari: 'X 1', ke: 'XI IPA 1', jumlah: 2 },
        { dari: 'XI IPA 1', ke: 'XI IPA 1', jumlah: 1 },
        { dari: 'XII IPA 1', ke: 'Lulus', jumlah: 1 },
      ],
    });
  });

  it('header harus sama dengan templat', () => {
    const nama = KOLOM_KENAIKAN.map((k) => k.nama);
    expect(nama).toEqual(['NIS', 'NISN', 'Nama', 'Kelas lama', 'Status siswa', 'Kelas baru']);
    expect(headerKenaikanCocok(nama)).toBe(true);
    expect(headerKenaikanCocok([...nama].reverse())).toBe(false);
    expect(headerKenaikanCocok([])).toBe(false);
  });
});

describe('susunPembaruan', () => {
  const anggota = (id: number, nama: string, kelasId: number, noUrut: number) => ({ id, nama, nis: String(id), kelasId, noUrut });
  it('menyusun ulang noUrut menurut abjad hanya di kelas yang isinya berubah', () => {
    const aktif = [
      anggota(1, 'Citra', X1.id, 1),
      anggota(2, 'adi', X1.id, 2),
      anggota(3, 'Budi', XI1.id, 7),
      anggota(4, 'Dewi', XI1.id, 8),
      anggota(5, 'Eka', XI2.id, 9),
      anggota(6, 'Fani', XII1.id, 3),
    ];
    const hasil = susunPembaruan(
      [
        { baris: 2, siswaId: 1, status: 'NAIK', kelasLamaId: X1.id, kelasBaruId: XI1.id },
        { baris: 3, siswaId: 5, status: 'TINGGAL', kelasLamaId: XI2.id, kelasBaruId: XI2.id },
        { baris: 4, siswaId: 4, status: 'KELUAR', kelasLamaId: XI1.id, kelasBaruId: XI1.id },
      ],
      aktif,
    );
    expect(hasil.sort((a, b) => a.id - b.id)).toEqual([
      { id: 1, kelasId: XI1.id, status: 'AKTIF', noUrut: 2 },
      { id: 2, kelasId: X1.id, status: 'AKTIF', noUrut: 1 },
      { id: 3, kelasId: XI1.id, status: 'AKTIF', noUrut: 1 },
      { id: 4, kelasId: XI1.id, status: 'KELUAR', noUrut: 8 },
    ]);
  });

  it('semua tinggal di kelas yang sama: tidak ada yang diubah', () => {
    expect(susunPembaruan([{ baris: 2, siswaId: 5, status: 'TINGGAL', kelasLamaId: XI2.id, kelasBaruId: XI2.id }], [anggota(5, 'Eka', XI2.id, 9)])).toEqual([]);
  });
});
