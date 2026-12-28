import { Download, Lock } from 'lucide-react';
import { JudulHalaman } from '@/components/StafShell';
import type { SelLeger } from '@/lib/aturanNilai';
import { bacaPeriode, labelPeriode, nilaiPeriode, samaPeriode } from '@/lib/aturanPeriode';
import { wajibAdmin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { angkaDesimal, LABEL_JENIS_UJIAN } from '@/lib/format';
import { daftarPeriodeKelas, legerGabungan, SEMUA_KELAS, statusMapel } from '@/lib/leger';
import { periodeSekarang } from '@/lib/periode';

export const dynamic = 'force-dynamic';

function Sel({ c, dikunci }: { c: SelLeger; dikunci: boolean }) {
  if (c.keadaan === 'NILAI') return <span className={dikunci ? 'font-semibold' : 'text-slate-600'}>{c.nilai}</span>;
  if (c.keadaan === 'BELUM_DINILAI') return <span className="lencana bg-amber-100 text-amber-800">belum</span>;
  if (c.keadaan === 'TIDAK_HADIR')
    return (
      <span className="font-semibold text-rose-600" title="Tidak hadir">
        TH
      </span>
    );
  return <span className="font-bold text-slate-400">·</span>;
}

/** Kotak kecil berisi contoh isi sel, untuk keterangan di bawah tabel. */
function ContohSel({ children }: { children: React.ReactNode }) {
  return <span className="grid h-7 min-w-9 shrink-0 place-items-center rounded-md border border-slate-200 bg-white px-1.5">{children}</span>;
}

/** Arti isi sel yang bukan angka. */
const LEGENDA: { keadaan: Exclude<SelLeger['keadaan'], 'NILAI'>; arti: string }[] = [
  { keadaan: 'TIDAK_HADIR', arti: 'Tidak hadir' },
  { keadaan: 'BELUM_DINILAI', arti: 'Ikut ujian, Nilai Akhir belum diisi' },
  { keadaan: 'TIDAK_TERDAFTAR', arti: 'Bukan peserta sesi mapel itu' },
];

/** Leger nilai satu kelas, atau semua kelas di grup admin ("Tanpa Filter"): Nilai Akhir semua mapel pada satu periode dan jenis ujian (admin, sesuai grupnya). */
export default async function LegerNilai({ searchParams }: { searchParams: Promise<{ kelas?: string; periode?: string; jenis?: string }> }) {
  const { grupIds } = await wajibAdmin();
  const sp = await searchParams;
  const daftarKelas = await prisma.kelas.findMany({ where: { grupId: { in: grupIds } }, orderBy: [{ tingkat: 'asc' }, { nama: 'asc' }] });
  const semua = sp.kelas === SEMUA_KELAS;
  const kelas = daftarKelas.find((k) => k.id === Number(sp.kelas)) ?? daftarKelas[0];
  const kelasIds = semua ? daftarKelas.map((k) => k.id) : kelas ? [kelas.id] : [];
  const periode = bacaPeriode(sp.periode) ?? (await periodeSekarang());
  const jenis = sp.jenis && LABEL_JENIS_UJIAN[sp.jenis] ? sp.jenis : 'PAS';
  const pilihanPeriode = await daftarPeriodeKelas(...kelasIds);
  if (!pilihanPeriode.some((p) => samaPeriode(p, periode))) pilihanPeriode.unshift(periode);
  const L = kelas ? await legerGabungan(kelasIds, periode, jenis) : null;
  const unduh = kelas ? `/api/admin/leger?${new URLSearchParams({ kelas: semua ? SEMUA_KELAS : String(kelas.id), periode: nilaiPeriode(periode), jenis })}` : '';
  const jumlahNilaiMapel = L ? L.kolom.reduce((n, k) => n + k.jumlahKelas, 0) : 0;
  const belumDikunci = L ? jumlahNilaiMapel - L.kolom.reduce((n, k) => n + k.terkunci, 0) : 0;

  return (
    <>
      <JudulHalaman
        judul="Daftar nilai"
        aksi={
          L && L.kolom.length > 0 ? (
            <a href={unduh} className="btn-emas">
              <Download className="h-4 w-4" /> Ekspor Excel
            </a>
          ) : undefined
        }
      />
      <form method="get" className="kartu mb-4 flex flex-wrap items-end gap-3 p-4">
        <div className="grow">
          <label className="label" htmlFor="kelas">
            Kelas
          </label>
          <select id="kelas" name="kelas" className="input" defaultValue={semua ? SEMUA_KELAS : kelas?.id}>
            {kelas && <option value={SEMUA_KELAS}>Tanpa Filter</option>}
            {daftarKelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama}
              </option>
            ))}
          </select>
        </div>
        <div className="grow">
          <label className="label" htmlFor="periode">
            Tahun ajaran & semester
          </label>
          <select id="periode" name="periode" className="input" defaultValue={nilaiPeriode(periode)}>
            {pilihanPeriode.map((p) => (
              <option key={nilaiPeriode(p)} value={nilaiPeriode(p)}>
                {labelPeriode(p)}
              </option>
            ))}
          </select>
        </div>
        <div className="grow">
          <label className="label" htmlFor="jenis">
            Jenis ujian
          </label>
          <select id="jenis" name="jenis" className="input" defaultValue={jenis}>
            {Object.entries(LABEL_JENIS_UJIAN).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <button className="btn-primer">Tampilkan</button>
      </form>

      {!kelas ? (
        <div className="kartu p-10 text-center text-slate-500">Belum ada kelas di grup Anda.</div>
      ) : !L || !L.kolom.length ? (
        <div className="kartu p-10 text-center text-slate-500">
          Belum ada sesi {LABEL_JENIS_UJIAN[jenis]} untuk {semua ? 'semua kelas' : kelas.nama} pada {labelPeriode(periode)}.
        </div>
      ) : (
        <>
          {belumDikunci > 0 && (
            <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              {belumDikunci} dari {jumlahNilaiMapel} {semua ? 'daftar nilai mapel per kelas' : 'mapel'} belum dikunci guru, jadi nilainya masih bisa berubah.
            </p>
          )}
          <div className="kartu overflow-x-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama</th>
                  {semua && <th>Kelas</th>}
                  {L.kolom.map((k) => (
                    <th key={k.mapelId} className="text-center">
                      <div>{k.mapel}</div>
                      <div className="mt-1 font-normal">
                        {k.terkunci === k.jumlahKelas ? (
                          <span className="lencana bg-emerald-100 text-emerald-700">
                            <Lock className="h-3 w-3" /> Dikunci
                          </span>
                        ) : (
                          <span className={`lencana ${k.ditutup ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{statusMapel(k)}</span>
                        )}
                      </div>
                      {!semua && k.jumlahSesi > 1 && <div className="mt-1 text-[11px] font-normal text-slate-500">{k.jumlahSesi} sesi; dipakai yang terakhir</div>}
                    </th>
                  ))}
                  <th className="text-center">Rata-rata</th>
                </tr>
              </thead>
              <tbody>
                {L.baris.map((b, i) => (
                  <tr key={`${b.kelas.id}-${b.siswa.id}`} className="hover:bg-slate-50">
                    <td className="angka text-slate-500">{semua ? i + 1 : b.siswa.noUrut}</td>
                    <td>
                      <div className="font-semibold">{b.siswa.nama}</div>
                      <div className="font-mono text-xs text-slate-500">{b.siswa.nis}</div>
                    </td>
                    {semua && <td className="whitespace-nowrap">{b.kelas.nama}</td>}
                    {b.sel.map((c, i) => (
                      <td key={L.kolom[i].mapelId} className="angka text-center">
                        <Sel c={c} dikunci={b.dikunci[i]} />
                      </td>
                    ))}
                    <td className="angka text-center font-semibold">{b.rataRata != null ? angkaDesimal(b.rataRata) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-600">
            {LEGENDA.map(({ keadaan, arti }) => (
              <li key={keadaan} className="flex items-center gap-2">
                <ContohSel>
                  <Sel c={{ keadaan }} dikunci={false} />
                </ContohSel>
                {arti}
              </li>
            ))}
            <li className="flex items-center gap-2">
              <ContohSel>
                <span className="font-semibold text-slate-900">Rata-rata</span>
              </ContohSel>
              Dihitung dari nilai yang ada
            </li>
          </ul>
        </>
      )}
    </>
  );
}
