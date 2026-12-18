import { Lambang } from '@/components/Logo';
import { TeksKaya } from '@/components/TeksKaya';
import { LABEL_SEMESTER, type Periode } from '@/lib/aturanPeriode';
import { HURUF_OPSI, kunciSoal, urlGambarSoal } from '@/lib/cetakSoal';
import { LABEL_JENIS_UJIAN } from '@/lib/format';

export type SoalCetak = {
  id: number;
  nomor: number;
  tipe: string;
  teks: string;
  gambar: string[];
  pedoman: string | null;
  opsi: { teks: string; benar: boolean }[];
};

type Props = {
  kop: { namaSekolah: string; periode: Periode };
  paket: { judul: string; mapel: string; tingkat: string; jenisUjian: string };
  soal: SoalCetak[];
  denganKunci: boolean;
};

/**
 * Lembar soal siap cetak / simpan PDF (Saran #2). Server component tanpa 'use client', jadi rumus KaTeX dirender di server.
 * Urutan soal dan opsi mengikuti paket asli. Kunci jawaban dan pedoman esai hanya dicetak bila `denganKunci`, di halaman baru.
 */
export function LembarSoalCetak({ kop, paket, soal, denganKunci }: Props) {
  const jenis = LABEL_JENIS_UJIAN[paket.jenisUjian] ?? paket.jenisUjian;
  const identitas: [string, string][] = [
    ['Mata pelajaran', paket.mapel],
    ['Kelas', paket.tingkat],
    ['Paket soal', paket.judul],
    ['Jumlah soal', `${soal.length} soal`],
  ];
  return (
    <article className="lembar-cetak kartu mx-auto max-w-3xl p-8 text-[15px] leading-relaxed text-slate-900">
      <header className="flex items-center gap-4 border-b-2 border-slate-900 pb-4">
        <Lambang className="h-16 w-16 shrink-0" />
        <div>
          <div className="font-heading text-lg font-bold uppercase">{kop.namaSekolah}</div>
          <div className="text-sm">
            Soal {jenis} · Tahun Ajaran {kop.periode.tahunAjaran} · Semester {LABEL_SEMESTER[kop.periode.semester]}
          </div>
        </div>
      </header>

      <table className="mt-4">
        <tbody>
          {identitas.map(([l, v]) => (
            <tr key={l}>
              <td className="w-40 py-0.5 align-top">{l}</td>
              <td className="w-4 py-0.5 align-top">:</td>
              <td className="py-0.5 font-medium">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ol className="mt-6 space-y-5">
        {soal.map((s) => (
          <li key={s.id} className="flex gap-3 break-inside-avoid">
            <span className="w-7 shrink-0 text-right font-semibold">{s.nomor}.</span>
            <div className="min-w-0 flex-1">
              <TeksKaya teks={s.teks} className="whitespace-pre-wrap" />
              {s.gambar.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-3">
                  {s.gambar.map((g) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={g} src={urlGambarSoal(g)} alt="" className="max-h-[70mm] max-w-full object-contain" />
                  ))}
                </div>
              )}
              {s.tipe === 'PGK' && <p className="mt-1 text-sm italic text-slate-600">Pilih semua jawaban yang benar (boleh lebih dari satu).</p>}
              {(s.tipe === 'PG' || s.tipe === 'PGK') && (
                <ol className="mt-2 space-y-1">
                  {s.opsi.map((o, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="w-5 shrink-0">{HURUF_OPSI[i]}.</span>
                      <TeksKaya teks={o.teks} inline className="min-w-0 flex-1" />
                    </li>
                  ))}
                </ol>
              )}
              {s.tipe === 'BS' && <p className="mt-2">{s.opsi.map((o) => o.teks).join(' / ')}</p>}
            </div>
          </li>
        ))}
      </ol>

      {denganKunci && (
        <section className="mt-10 break-before-page">
          <h2 className="font-heading text-base font-bold">Kunci jawaban</h2>
          <table className="mt-3 w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="w-14 border border-slate-400 px-2 py-1.5 text-center font-semibold">No</th>
                <th className="border border-slate-400 px-2 py-1.5 text-left font-semibold">Kunci / pedoman</th>
              </tr>
            </thead>
            <tbody>
              {soal.map((s) => {
                const kunci = kunciSoal(s);
                return (
                  <tr key={s.id} className="break-inside-avoid">
                    <td className="border border-slate-400 px-2 py-1.5 text-center align-top">{s.nomor}</td>
                    <td className="border border-slate-400 px-2 py-1.5 align-top">
                      {kunci !== null ? (
                        <span className="font-semibold">{kunci}</span>
                      ) : s.pedoman ? (
                        <TeksKaya teks={s.pedoman} className="whitespace-pre-wrap" />
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      <footer className="mt-8 border-t border-slate-300 pt-2 text-xs text-slate-500">Dicetak dari Sistem Ujian Online {kop.namaSekolah}</footer>
    </article>
  );
}
