import { AlertTriangle, ArrowLeft, Check } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RincianDihapus } from '@/components/guru/RincianDihapus';
import { DaftarCatatan, PengaturUnsur, SakelarUnsur, Unsur } from '@/components/guru/UnsurAnalisis';
import { JudulHalaman } from '@/components/StafShell';
import { TeksKaya } from '@/components/TeksKaya';
import { analisisButir } from '@/lib/analisisButir';
import { mengampuKelas } from '@/lib/aturanPenugasan';
import { wajibGuru } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { angkaDesimal, desimal2, LABEL_TIPE_SOAL } from '@/lib/format';
import { idSah } from '@/lib/idParam';
import { rekapKelas } from '@/lib/rekap';

export const dynamic = 'force-dynamic';

const WARNA_KATEGORI: Record<string, string> = {
  Mudah: 'bg-emerald-100 text-emerald-700',
  Sedang: 'bg-blue-100 text-navy',
  Sukar: 'bg-rose-100 text-rose-700',
  'Baik sekali': 'bg-emerald-100 text-emerald-700',
  Baik: 'bg-emerald-100 text-emerald-700',
  Cukup: 'bg-blue-100 text-navy',
  Jelek: 'bg-amber-100 text-amber-800',
  Negatif: 'bg-rose-100 text-rose-700',
};

function Metrik({ label, nilai, kategori }: { label: string; nilai: number | null; kategori: string | null }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="angka font-semibold">{nilai == null ? '—' : desimal2(nilai)}</span>
      {kategori && <span className={`lencana ${WARNA_KATEGORI[kategori] ?? 'bg-slate-100 text-slate-600'}`}>{kategori}</span>}
    </span>
  );
}

/** Analisis butir soal untuk satu kelas pada satu sesi (beserta susulannya). */
export default async function AnalisisButir({ params, searchParams }: { params: Promise<{ sesiId: string }>; searchParams: Promise<{ kelas?: string }> }) {
  const { guru } = await wajibGuru();
  const sesiId = Number((await params).sesiId);
  const kelasId = Number((await searchParams).kelas);
  if (!idSah(sesiId)) notFound();
  const sesi = await prisma.sesiUjian.findUnique({ where: { id: sesiId }, include: { paket: true } });
  // Akses sama dengan daftar koreksi kelas: sesi sudah ditutup dan guru mengajar mapel ini di kelas tersebut.
  if (!sesi || !sesi.ditutupAt || !mengampuKelas(guru.penugasan, kelasId, sesi.paket.mapelId)) notFound();

  // P3-47: soal (opsi terurut, untuk huruf pengecoh), jawaban, dan poin esai diambil dari rekap, tanpa memuat ulang.
  const r = await rekapKelas(sesiId, kelasId);
  if (sesi.rincianDihapusAt) return <RincianDihapus href={`/guru/koreksi/${sesiId}?kelas=${kelasId}`} kelas={r.kelas.nama} keterangan="Analisis butir soal" />;
  const hasil = analisisButir(
    r.soal,
    r.baris.filter((b) => b.jamMasuk && !b.rincianDihapus).map((b) => ({ id: b.pesertaId, jawaban: b.jawaban, poinEsai: b.poinEsai })),
    r.sesi.paket,
  );
  const jumlah = (f: (b: (typeof hasil.butir)[number]) => boolean) => hasil.butir.filter(f).length;

  return (
    <>
      <Link href={`/guru/koreksi/${sesiId}?kelas=${kelasId}`} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Daftar peserta {r.kelas.nama}
      </Link>
      <JudulHalaman
        judul="Analisis butir soal"
        sub={`${r.sesi.paket.mapel.nama} · ${r.kelas.nama} · ${r.sesi.paket.jenisUjian} · ${hasil.n} siswa mengikuti ujian`}
      />

      {hasil.n === 0 ? (
        <div className="kartu p-10 text-center text-slate-500">Belum ada siswa di kelas ini yang mengikuti ujian.</div>
      ) : (
        <PengaturUnsur>
          {(hasil.n < 20 || hasil.esaiBelumLengkap) && (
            <div className="mb-4 space-y-1 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              {hasil.n < 20 && (
                <p className="flex gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  Jumlah siswa sedikit ({hasil.n}), jadi hasil analisis, terutama daya beda, belum bisa diandalkan. Pakai sebagai petunjuk awal.
                  {!hasil.bisaDayaBeda && ' Daya beda butuh minimal 4 siswa.'}
                </p>
              )}
              {hasil.esaiBelumLengkap && (
                <p className="flex gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  Sebagian jawaban esai belum dinilai. Esai yang belum dinilai dihitung 0 saat menyusun kelompok atas dan bawah.
                </p>
              )}
            </div>
          )}

          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <div className="kartu p-4">
              <div className="text-xs text-slate-500">Siswa dianalisis</div>
              <div className="angka font-heading text-2xl font-bold">{hasil.n}</div>
              <div className="text-xs text-slate-500">
                {hasil.bisaDayaBeda ? `Kelompok atas & bawah: masing-masing ${hasil.kelompok} siswa (${hasil.metode})` : 'Kelompok atas & bawah belum bisa dibentuk'}
              </div>
            </div>
            <SakelarUnsur />
            <Unsur nama="kesukaran">
              <div className="kartu p-4">
                <div className="text-xs text-slate-500">Tingkat kesukaran</div>
                <div className="mt-1 flex flex-wrap gap-1.5 text-sm">
                  {(['Mudah', 'Sedang', 'Sukar'] as const).map((k) => (
                    <span key={k} className={`lencana ${WARNA_KATEGORI[k]}`}>
                      {k} {jumlah((b) => b.kategoriKesukaran === k)}
                    </span>
                  ))}
                </div>
              </div>
            </Unsur>
            <Unsur nama="dayaBeda">
              <div className="kartu p-4">
                <div className="text-xs text-slate-500">Daya beda</div>
                <div className="mt-1 flex flex-wrap gap-1.5 text-sm">
                  {(['Baik sekali', 'Baik', 'Cukup', 'Jelek', 'Negatif'] as const).map((k) => (
                    <span key={k} className={`lencana ${WARNA_KATEGORI[k]}`}>
                      {k} {jumlah((b) => b.kategoriDayaBeda === k)}
                    </span>
                  ))}
                </div>
              </div>
            </Unsur>
          </div>

          <section className="space-y-3">
            {hasil.butir.map((b) => (
              <article key={b.soalId} className="kartu p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy font-heading text-sm font-bold text-white">{b.nomor}</span>
                  <span className="lencana bg-slate-100 text-slate-700">{LABEL_TIPE_SOAL[b.tipe] ?? b.tipe}</span>
                  <span className="lencana bg-slate-100 text-slate-700">Bobot {b.bobot}</span>
                  <span className="flex flex-wrap gap-x-4 gap-y-1 sm:ml-auto">
                    <Unsur nama="kesukaran">
                      <Metrik label="Kesukaran" nilai={b.kesukaran} kategori={b.kategoriKesukaran} />
                    </Unsur>
                    <Unsur nama="dayaBeda">
                      <Metrik label="Daya beda" nilai={b.dayaBeda} kategori={b.kategoriDayaBeda} />
                    </Unsur>
                  </span>
                </div>
                <TeksKaya teks={b.teks} ringkas className="mt-2 line-clamp-2 text-sm text-slate-600" />
                {b.tipe === 'ESAI' ? (
                  <Unsur nama="kesukaran">
                    <p className="mt-3 text-sm text-slate-700">
                      {b.kesukaran == null ? 'Belum ada jawaban yang dinilai.' : `Rata-rata poin ${angkaDesimal(b.kesukaran * b.bobot)} dari ${b.bobot}.`} {b.dihitung} dari {hasil.n} jawaban
                      sudah dinilai.
                    </p>
                  </Unsur>
                ) : (
                  <Unsur nama="pengecoh">
                    <ul className="mt-3 space-y-1.5">
                      {b.opsi.map((o) => (
                        <li key={o.id} className="grid grid-cols-[minmax(0,40%)_1fr_auto] items-center gap-3 text-sm">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <strong className={o.benar ? 'text-emerald-700' : 'text-slate-700'}>{o.label}</strong>
                            {b.tipe !== 'BS' && <TeksKaya teks={o.teks} inline className="truncate text-slate-500" />}
                            {o.benar && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-label="Kunci" />}
                          </span>
                          <span className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                            <span
                              className={`block h-full rounded-full ${o.benar ? 'bg-emerald-500' : o.berfungsi ? 'bg-slate-400' : 'bg-amber-400'}`}
                              style={{ width: `${Math.round(o.persen * 100)}%` }}
                            />
                          </span>
                          <span className="angka text-xs text-slate-600">
                            {o.dipilih} siswa ({Math.round(o.persen * 100)}%)
                          </span>
                        </li>
                      ))}
                      {b.kosong > 0 && <li className="text-xs text-slate-500">Tidak menjawab: {b.kosong} siswa</li>}
                    </ul>
                  </Unsur>
                )}
                <DaftarCatatan catatan={b.catatan} />
              </article>
            ))}
          </section>

          <div className="kartu mt-4 space-y-1.5 p-4 text-xs text-slate-600">
            <p>
              <strong>Tingkat kesukaran (p)</strong>: proporsi skor yang diperoleh siswa pada butir itu. Pilihan ganda dan Benar/Salah memakai proporsi siswa yang benar; PG
              kompleks dengan skor sebagian dan esai memakai rata-rata poin ÷ bobot. Sukar &lt; 0,30 · Sedang 0,30–0,70 · Mudah &gt; 0,70.
            </p>
            <p>
              <strong>Daya beda (D)</strong>: p kelompok atas − p kelompok bawah, dengan kelompok disusun dari skor total ujian. Kurang dari 100 siswa dibagi dua sama besar;
              100 siswa atau lebih memakai 27% teratas dan terbawah. Negatif &lt; 0 · Jelek 0–0,19 · Cukup 0,20–0,39 · Baik 0,40–0,69 · Baik sekali ≥ 0,70.
            </p>
            <p>
              <strong>Pengecoh</strong> berfungsi bila dipilih minimal 5% siswa (batang abu-abu); yang di bawah itu berwarna kuning. Huruf opsi mengikuti urutan asli di editor,
              bukan urutan acak yang dilihat siswa.
            </p>
          </div>
        </PengaturUnsur>
      )}
    </>
  );
}
