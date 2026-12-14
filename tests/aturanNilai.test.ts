import { describe, expect, it } from 'vitest';
import {
  alasanTolakKunci,
  bacaPeriode,
  nilaiPeriode,
  periodeDariTanggal,
  pilihPesertaPerSiswa,
  susunLeger,
  urutPeriode,
  validasiAlasanBuka,
  type SelLeger,
} from '../src/lib/aturanNilai';

describe('periode tahun ajaran', () => {
  it('Juli–Desember Ganjil, Januari–Juni Genap; batas bulan memakai WIB', () => {
    expect(periodeDariTanggal(new Date('2026-12-07T03:00:00Z'))).toEqual({ tahunAjaran: '2026/2027', semester: 'Ganjil' });
    expect(periodeDariTanggal(new Date('2027-03-10T03:00:00Z'))).toEqual({ tahunAjaran: '2026/2027', semester: 'Genap' });
    // 30 Juni 18.00 UTC = 1 Juli 01.00 WIB
    expect(periodeDariTanggal(new Date('2027-06-30T18:00:00Z'))).toEqual({ tahunAjaran: '2027/2028', semester: 'Ganjil' });
  });

  it('parameter periode di URL dibaca ketat, dan urutan terbaru dulu', () => {
    const p = { tahunAjaran: '2026/2027', semester: 'Ganjil' };
    expect(bacaPeriode(nilaiPeriode(p))).toEqual(p);
    for (const x of [undefined, null, '', '2026|Ganjil', '2026/2027|Tengah', '2026/2027 Ganjil']) expect(bacaPeriode(x)).toBeNull();
    const daftar = [p, { tahunAjaran: '2026/2027', semester: 'Genap' }, { tahunAjaran: '2025/2026', semester: 'Genap' }];
    expect([...daftar].sort(urutPeriode).map(nilaiPeriode)).toEqual(['2026/2027|Genap', '2026/2027|Ganjil', '2025/2026|Genap']);
  });
});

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
