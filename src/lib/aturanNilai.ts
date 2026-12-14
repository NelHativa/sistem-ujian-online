// Aturan kunci nilai dan leger (fungsi murni, tanpa akses database).

export type Periode = { tahunAjaran: string; semester: string };

/**
 * Periode dari tanggal (zona WIB), mengikuti kalender tahun ajaran Juli–Juni: Juli–Desember = Ganjil, Januari–Juni = Genap.
 * Dipakai karena tahun ajaran/semester di Pengaturan belum bisa diubah dari aplikasi.
 */
export function periodeDariTanggal(d: Date): Periode {
  const wib = new Date(d.getTime() + 7 * 3600_000);
  const tahun = wib.getUTCFullYear();
  return wib.getUTCMonth() + 1 >= 7 ? { tahunAjaran: `${tahun}/${tahun + 1}`, semester: 'Ganjil' } : { tahunAjaran: `${tahun - 1}/${tahun}`, semester: 'Genap' };
}

/** Periode sebuah sesi ujian, dari tanggal mulainya. */
export const periodeSesi = (s: { mulai: Date }) => periodeDariTanggal(s.mulai);
export const labelPeriode = (p: Periode) => `${p.tahunAjaran} ${p.semester}`;
export const samaPeriode = (a: Periode, b: Periode) => a.tahunAjaran === b.tahunAjaran && a.semester === b.semester;
/** Nilai parameter URL untuk periode, mis. "2026/2027|Ganjil". */
export const nilaiPeriode = (p: Periode) => `${p.tahunAjaran}|${p.semester}`;

export function bacaPeriode(teks: string | null | undefined): Periode | null {
  const m = /^(\d{4})\/(\d{4})\|(Ganjil|Genap)$/.exec(teks ?? '');
  return m ? { tahunAjaran: `${m[1]}/${m[2]}`, semester: m[3] } : null;
}

/** Urutan terbaru dulu: tahun ajaran menurun, lalu Genap sebelum Ganjil. */
export function urutPeriode(a: Periode, b: Periode) {
  if (a.tahunAjaran !== b.tahunAjaran) return a.tahunAjaran < b.tahunAjaran ? 1 : -1;
  if (a.semester === b.semester) return 0;
  return a.semester === 'Genap' ? -1 : 1;
}

/**
 * Syarat mengunci nilai satu kelas pada satu sesi (beserta susulannya). null = boleh dikunci.
 * Yang tidak mengikuti ujian (jamMasuk kosong) tidak perlu Nilai Akhir.
 */
export function alasanTolakKunci(baris: { nama: string; jamMasuk: Date | null; nilaiAkhir: number | null }[], susulanBelumDitutup: number): string | null {
  if (susulanBelumDitutup > 0) return 'Masih ada sesi susulan yang belum ditutup. Kunci nilai setelah susulan selesai dan dinilai.';
  const ikut = baris.filter((b) => b.jamMasuk);
  if (!ikut.length) return 'Belum ada siswa yang mengikuti ujian.';
  const belum = ikut.filter((b) => b.nilaiAkhir == null);
  if (belum.length) return `Nilai Akhir belum diisi untuk ${belum.length} siswa: ${belum.slice(0, 5).map((b) => b.nama).join(', ')}${belum.length > 5 ? ', …' : ''}.`;
  return null;
}

/** Membuka kunci nilai wajib disertai alasan yang tercatat di riwayat. null = alasan sah. */
export function validasiAlasanBuka(alasan: unknown): string | null {
  return typeof alasan === 'string' && alasan.trim().length >= 10 ? null : 'Alasan membuka kunci wajib diisi, minimal 10 karakter.';
}

/** Isi satu sel leger. TIDAK_TERDAFTAR: siswa bukan peserta sesi mapel itu. */
export type SelLeger = { keadaan: 'NILAI'; nilai: number } | { keadaan: 'BELUM_DINILAI' | 'TIDAK_HADIR' | 'TIDAK_TERDAFTAR' };

/** Susun baris leger: satu sel per mapel, rata-rata dari Nilai Akhir yang ada saja (2 desimal). */
export function susunLeger<S extends { id: number }>(siswa: S[], kolom: { nilai: Map<number, SelLeger> }[]) {
  return siswa.map((s) => {
    const sel = kolom.map((k): SelLeger => k.nilai.get(s.id) ?? { keadaan: 'TIDAK_TERDAFTAR' });
    const ada = sel.flatMap((c) => (c.keadaan === 'NILAI' ? [c.nilai] : []));
    const rataRata = ada.length ? Math.round((ada.reduce((x, y) => x + y, 0) / ada.length) * 100) / 100 : null;
    return { siswa: s, sel, rataRata, jumlahNilai: ada.length };
  });
}

/**
 * Baris peserta yang dipakai rekap untuk tiap siswa (SUS-04, P3-47). Di antara baris susulan, yang diikuti siswa (punya jamMasuk)
 * diutamakan; bila tidak ada, susulan terakhir (T-1: siswa yang tidak hadir di reguler dan susulan-1 lalu ikut susulan-2 memakai
 * susulan-2). Siswa tanpa baris susulan memakai baris pertama. "Terakhir" mengikuti urutan `peserta` (pemanggil mengurutkan
 * menurut jam mulai sesi). Urutan hasil mengikuti `siswa`; siswa tanpa baris peserta dilewati. Satu kali lewat dengan Map.
 */
export function pilihPesertaPerSiswa<S extends { id: number }, P extends { siswaId: number; sesiId: number; jamMasuk: Date | null }>(
  siswa: readonly S[],
  peserta: readonly P[],
  tipeSesi: ReadonlyMap<number, string>,
): { siswa: S; peserta: P }[] {
  // 0 = reguler, 1 = susulan tidak diikuti, 2 = susulan diikuti. Peringkat sama: reguler tetap yang pertama, susulan diganti yang terakhir.
  const peringkat = (p: P) => (tipeSesi.get(p.sesiId) !== 'SUSULAN' ? 0 : p.jamMasuk ? 2 : 1);
  const pilihan = new Map<number, P>();
  for (const p of peserta) {
    const ada = pilihan.get(p.siswaId);
    if (!ada || peringkat(p) > peringkat(ada) || (peringkat(p) > 0 && peringkat(p) === peringkat(ada))) pilihan.set(p.siswaId, p);
  }
  return siswa.flatMap((s) => {
    const p = pilihan.get(s.id);
    return p ? [{ siswa: s, peserta: p }] : [];
  });
}
