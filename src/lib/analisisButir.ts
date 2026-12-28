// Analisis butir soal (fungsi murni, tanpa akses database): tingkat kesukaran, daya beda, dan efektivitas pengecoh.
import { hitungNilai, skorSoal, type AturanSkor } from './penilaian';

const HURUF = ['A', 'B', 'C', 'D', 'E', 'F'];

export type SoalAnalisis = { id: number; nomor: number; tipe: string; teks: string; bobot: number; opsi: { id: number; teks: string; benar: boolean }[] };
export type PesertaAnalisis = { id: number; jawaban: Map<number, unknown>; poinEsai: Record<string, number> };

/** Unsur analisis yang bisa disembunyikan guru di halaman analisis. */
export type UnsurAnalisis = 'kesukaran' | 'dayaBeda' | 'pengecoh';
/** `unsur` null = catatan yang selalu tampil. */
export type CatatanButir = { unsur: UnsurAnalisis | null; teks: string };

/** Pengecoh dianggap berfungsi bila dipilih minimal 5% siswa. */
export const BATAS_PENGECOH = 0.05;

const bulat2 = (x: number) => Math.round(x * 100) / 100;
const rata = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Tingkat kesukaran p (proporsi skor yang diperoleh): < 0,30 sukar; 0,30–0,70 sedang; > 0,70 mudah. */
export function kategoriKesukaran(p: number) {
  return p < 0.3 ? 'Sukar' : p <= 0.7 ? 'Sedang' : 'Mudah';
}

/** Daya beda D = p kelompok atas − p kelompok bawah. */
export function kategoriDayaBeda(d: number) {
  return d < 0 ? 'Negatif' : d < 0.2 ? 'Jelek' : d < 0.4 ? 'Cukup' : d < 0.7 ? 'Baik' : 'Baik sekali';
}

/** Besar kelompok atas dan bawah: kurang dari 100 siswa dibagi dua sama besar (siswa tengah dilewati bila ganjil); 100 atau lebih memakai 27%. */
export function ukuranKelompok(n: number) {
  return n >= 100 ? Math.round(n * 0.27) : Math.floor(n / 2);
}

const pilihanSiswa = (isi: unknown): number[] =>
  Array.isArray(isi) ? [...new Set(isi.filter((v): v is number => typeof v === 'number'))] : typeof isi === 'number' ? [isi] : [];

/**
 * Analisis semua butir untuk sekelompok siswa yang mengikuti ujian. Butir yang tidak dijawab dihitung 0.
 * Esai yang belum dinilai tidak ikut dihitung pada butir itu, tetapi tetap 0 pada skor total pengurut kelompok.
 */
export function analisisButir(soal: SoalAnalisis[], peserta: PesertaAnalisis[], aturan: AturanSkor) {
  const n = peserta.length;
  const skorTotal = new Map(
    peserta.map((p) => {
      const h = hitungNilai(soal, p.jawaban, p.poinEsai, aturan);
      return [p.id, h.skorObjektif + h.poinEsaiTotal];
    }),
  );
  const urut = [...peserta].sort((a, b) => (skorTotal.get(b.id) ?? 0) - (skorTotal.get(a.id) ?? 0));
  const k = ukuranKelompok(n);
  const atas = new Set(urut.slice(0, k).map((p) => p.id));
  const bawah = new Set(urut.slice(n - k).map((p) => p.id));
  const bisaDayaBeda = k >= 2;

  const butir = soal.map((s) => {
    const fraksi = (p: PesertaAnalisis): number | null => {
      if (s.bobot <= 0) return 0;
      if (s.tipe === 'ESAI') {
        const v = p.poinEsai[String(s.id)];
        return typeof v === 'number' ? Math.min(Math.max(v, 0), s.bobot) / s.bobot : null;
      }
      return (skorSoal(s, p.jawaban.get(s.id), aturan) ?? 0) / s.bobot;
    };
    const dihitung = peserta.flatMap((p) => {
      const f = fraksi(p);
      return f == null ? [] : [{ id: p.id, f }];
    });
    const pRata = rata(dihitung.map((x) => x.f));
    const kesukaran = pRata == null ? null : bulat2(pRata);
    const pAtas = rata(dihitung.filter((x) => atas.has(x.id)).map((x) => x.f));
    const pBawah = rata(dihitung.filter((x) => bawah.has(x.id)).map((x) => x.f));
    const dayaBeda = bisaDayaBeda && pAtas != null && pBawah != null ? bulat2(pAtas - pBawah) : null;

    const pilih = peserta.map((p) => ({ id: p.id, opsi: pilihanSiswa(p.jawaban.get(s.id)) }));
    const opsi =
      s.tipe === 'ESAI'
        ? []
        : s.opsi.map((o, i) => {
            const yang = pilih.filter((x) => x.opsi.includes(o.id));
            const persen = n ? yang.length / n : 0;
            return {
              id: o.id,
              // Huruf mengikuti urutan asli di editor, bukan urutan acak yang dilihat siswa.
              label: s.tipe === 'BS' ? o.teks : HURUF[i],
              teks: o.teks,
              benar: o.benar,
              dipilih: yang.length,
              persen,
              atas: yang.filter((x) => atas.has(x.id)).length,
              bawah: yang.filter((x) => bawah.has(x.id)).length,
              berfungsi: o.benar ? null : persen >= BATAS_PENGECOH,
            };
          });
    const kosong = s.tipe === 'ESAI' ? 0 : pilih.filter((x) => !x.opsi.length).length;

    const catatan: CatatanButir[] = [];
    const catat = (unsur: CatatanButir['unsur'], teks: string) => catatan.push({ unsur, teks });
    if (dayaBeda != null && dayaBeda < 0) catat('dayaBeda', 'Daya beda negatif: siswa kelompok bawah lebih sering benar daripada kelompok atas. Periksa kunci dan rumusan soal.');
    else if (dayaBeda != null && dayaBeda < 0.2) catat('dayaBeda', 'Daya beda jelek: soal kurang membedakan siswa yang sudah dan belum menguasai materi.');
    const mati = opsi.filter((o) => o.berfungsi === false).map((o) => o.label);
    if (mati.length) catat('pengecoh', `Pengecoh tidak berfungsi (dipilih kurang dari 5% siswa): ${mati.join(', ')}.`);
    if (s.tipe === 'PG' || s.tipe === 'BS') {
      const kunci = opsi.find((o) => o.benar);
      const lebih = opsi.filter((o) => !o.benar && kunci && o.dipilih > kunci.dipilih).map((o) => o.label);
      if (lebih.length) catat('pengecoh', `Pengecoh ${lebih.join(', ')} dipilih lebih banyak daripada kunci. Periksa kunci jawaban.`);
    }
    if (s.tipe === 'ESAI' && dihitung.length < n) catat(null, `Baru ${dihitung.length} dari ${n} jawaban yang dinilai.`);

    return {
      soalId: s.id,
      nomor: s.nomor,
      tipe: s.tipe,
      teks: s.teks,
      bobot: s.bobot,
      dihitung: dihitung.length,
      kesukaran,
      kategoriKesukaran: kesukaran == null ? null : kategoriKesukaran(kesukaran),
      dayaBeda,
      kategoriDayaBeda: dayaBeda == null ? null : kategoriDayaBeda(dayaBeda),
      opsi,
      kosong,
      catatan,
    };
  });

  return { n, kelompok: k, metode: n >= 100 ? '27%' : '50%', bisaDayaBeda, esaiBelumLengkap: butir.some((b) => b.tipe === 'ESAI' && b.dihitung < n), butir };
}
