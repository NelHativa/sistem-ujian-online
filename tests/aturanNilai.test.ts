import { describe, expect, it } from 'vitest';
import {
  alasanTolakKunci,
  gabungLeger,
  pilihPesertaPerSiswa,
  susunLeger,
  validasiAlasanBuka,
  type SelLeger,
} from '../src/lib/aturanNilai';

describe('kunci nilai', () => {
  const s = (nama: string, masuk: boolean, nilaiAkhir: number | null) => ({ nama, jamMasuk: masuk ? new Date() : null, nilaiAkhir });

  it('boleh dikunci bila semua yang mengikuti ujian sudah punya Nilai Akhir; yang tidak hadir diabaikan', () => {
    expect(alasanTolakKunci([s('Andi', true, 80), s('Bagas', false, null)], 0)).toBeNull();
  });

  it('ditolak bila Nilai Akhir belum lengkap, susulan belum ditutup, atau belum ada peserta', () => {
    expect(alasanTolakKunci([s('Andi', true, 80), s('Budi', true, null)], 0)).toBe('Nilai Akhir belum diisi untuk 1 siswa: Budi.');
    expect(alasanTolakKunci([s('Andi', true, 80)], 1)).toMatch(/susulan/);
    expect(alasanTolakKunci([s('Andi', false, null)], 0)).toBe('Belum ada siswa yang mengikuti ujian.');
  });

  it('membuka kunci wajib beralasan, minimal 10 karakter', () => {
    expect(validasiAlasanBuka('sanggahan siswa no. 5')).toBeNull();
    for (const x of [undefined, '', '   singkat  ', 1234567890]) expect(validasiAlasanBuka(x)).not.toBeNull();
  });
});

describe('leger', () => {
  it('satu sel per mapel; siswa tanpa data = bukan peserta; rata-rata dari nilai yang ada (2 desimal)', () => {
    const siswa = [{ id: 1 }, { id: 2 }, { id: 3 }];
    const kolom = [
      { nilai: new Map<number, SelLeger>([[1, { keadaan: 'NILAI', nilai: 80 }], [2, { keadaan: 'TIDAK_HADIR' }]]) },
      { nilai: new Map<number, SelLeger>([[1, { keadaan: 'NILAI', nilai: 75 }], [2, { keadaan: 'BELUM_DINILAI' }]]) },
      { nilai: new Map<number, SelLeger>([[1, { keadaan: 'NILAI', nilai: 77 }]]) },
    ];
    const [a, b, c] = susunLeger(siswa, kolom);
    expect(a.rataRata).toBe(77.33);
    expect(a.jumlahNilai).toBe(3);
    expect(b.sel.map((x) => x.keadaan)).toEqual(['TIDAK_HADIR', 'BELUM_DINILAI', 'TIDAK_TERDAFTAR']);
    expect(b.rataRata).toBeNull();
    expect(c.sel.every((x) => x.keadaan === 'TIDAK_TERDAFTAR')).toBe(true);
  });
});

describe('gabungLeger (Tanpa Filter)', () => {
  const kolom = (mapelId: number, mapel: string, dikunci: boolean, ditutup = true) => ({ mapelId, mapel, dikunci, ditutup, jumlahSesi: 1 });
  const nilai = (n: number): SelLeger => ({ keadaan: 'NILAI', nilai: n });

  it('nilai tetap di mapelnya walau urutan mapel tiap kelas berbeda; kunci dihitung per kelas', () => {
    const g = gabungLeger([
      { kelas: { id: 1, nama: 'XI IPA 1' }, kolom: [kolom(7, 'Matematika', true), kolom(5, 'Biologi', false)], baris: [{ siswa: { id: 10 }, sel: [nilai(80), nilai(60)], rataRata: 70 }] },
      { kelas: { id: 2, nama: 'XI IPS 1' }, kolom: [kolom(7, 'Matematika', false, false)], baris: [{ siswa: { id: 20 }, sel: [nilai(90)], rataRata: 90 }] },
    ]);
    expect(g.kolom.map((k) => [k.mapel, k.terkunci, k.jumlahKelas, k.ditutup])).toEqual([
      ['Biologi', 0, 1, true],
      ['Matematika', 1, 2, false],
    ]);
    expect(g.baris.map((b) => [b.kelas.nama, b.sel, b.dikunci, b.rataRata])).toEqual([
      ['XI IPA 1', [nilai(60), nilai(80)], [false, true], 70],
      ['XI IPS 1', [{ keadaan: 'TIDAK_TERDAFTAR' }, nilai(90)], [false, false], 90],
    ]);
  });

  it('tanpa kelas = tabel kosong', () => {
    expect(gabungLeger([])).toEqual({ kolom: [], baris: [] });
  });
});

describe('pilihPesertaPerSiswa (SUS-04)', () => {
  const tipe = new Map([
    [1, 'REGULER'],
    [2, 'SUSULAN'],
    [3, 'SUSULAN'],
  ]);
  const [A, B, C] = [{ id: 10 }, { id: 20 }, { id: 30 }];
  const masuk = new Date('2026-12-10T01:00:00Z');

  it('urut mengikuti siswa, susulan diutamakan, siswa tanpa peserta dilewati', () => {
    const bSusulan = { id: 101, siswaId: 20, sesiId: 2, jamMasuk: null };
    const aReguler = { id: 102, siswaId: 10, sesiId: 1, jamMasuk: masuk };
    const bReguler = { id: 103, siswaId: 20, sesiId: 1, jamMasuk: null };
    expect(pilihPesertaPerSiswa([A, B, C], [bSusulan, aReguler, bReguler], tipe)).toEqual([
      { siswa: A, peserta: aReguler },
      { siswa: B, peserta: bSusulan },
    ]);
  });

  it('kelas tanpa peserta menghasilkan daftar kosong', () => {
    expect(pilihPesertaPerSiswa([A, B], [], tipe)).toEqual([]);
  });

  it('tidak hadir di reguler dan susulan-1, ikut susulan-2: memakai susulan-2 (T-1)', () => {
    const reguler = { id: 1, siswaId: 10, sesiId: 1, jamMasuk: null };
    const susulan1 = { id: 2, siswaId: 10, sesiId: 2, jamMasuk: null };
    const susulan2 = { id: 3, siswaId: 10, sesiId: 3, jamMasuk: masuk };
    expect(pilihPesertaPerSiswa([A], [reguler, susulan1, susulan2], tipe)).toEqual([{ siswa: A, peserta: susulan2 }]);
  });

  it('tidak hadir di semua susulan: memakai susulan terakhir (T-1)', () => {
    const reguler = { id: 1, siswaId: 10, sesiId: 1, jamMasuk: null };
    const susulan1 = { id: 2, siswaId: 10, sesiId: 2, jamMasuk: null };
    const susulan2 = { id: 3, siswaId: 10, sesiId: 3, jamMasuk: null };
    expect(pilihPesertaPerSiswa([A], [reguler, susulan1, susulan2], tipe)).toEqual([{ siswa: A, peserta: susulan2 }]);
  });
});
