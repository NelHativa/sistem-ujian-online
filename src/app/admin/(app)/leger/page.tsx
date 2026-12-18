import { Download, Lock } from 'lucide-react';
import { JudulHalaman } from '@/components/StafShell';
import type { SelLeger } from '@/lib/aturanNilai';
import { bacaPeriode, labelPeriode, nilaiPeriode, samaPeriode } from '@/lib/aturanPeriode';
import { wajibAdmin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { angkaDesimal, LABEL_JENIS_UJIAN } from '@/lib/format';
import { daftarPeriodeKelas, legerKelas, statusKolom } from '@/lib/leger';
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
  return <span className="text-slate-300">·</span>;
}

/** Leger nilai per kelas: Nilai Akhir semua mapel pada satu periode dan jenis ujian (admin, sesuai grupnya). */
export default async function LegerNilai({ searchParams }: { searchParams: Promise<{ kelas?: string; periode?: string; jenis?: string }> }) {
  const { grupIds } = await wajibAdmin();
  const sp = await searchParams;
  const daftarKelas = await prisma.kelas.findMany({ where: { grupId: { in: grupIds } }, orderBy: [{ tingkat: 'asc' }, { nama: 'asc' }] });
  const kelas = daftarKelas.find((k) => k.id === Number(sp.kelas)) ?? daftarKelas[0];
  const periode = bacaPeriode(sp.periode) ?? (await periodeSekarang());
  const jenis = sp.jenis && LABEL_JENIS_UJIAN[sp.jenis] ? sp.jenis : 'PAS';
  const pilihanPeriode = kelas ? await daftarPeriodeKelas(kelas.id) : [];
  if (!pilihanPeriode.some((p) => samaPeriode(p, periode))) pilihanPeriode.unshift(periode);
  const L = kelas ? await legerKelas(kelas.id, periode, jenis) : null;
  const unduh = kelas ? `/api/admin/leger?${new URLSearchParams({ kelas: String(kelas.id), periode: nilaiPeriode(periode), jenis })}` : '';
  const belumDikunci = L ? L.kolom.filter((k) => !k.dikunci).length : 0;

  return (
    <>
      <JudulHalaman
        judul="Leger nilai"
        sub="Gabungan Nilai Akhir semua mapel dalam satu kelas. Untuk rapor, pakai mapel yang nilainya sudah dikunci guru."
        aksi={
          L && L.kolom.length > 0 ? (
            <a href={unduh} className="btn-emas">
              <Download className="h-4 w-4" /> Ekspor Excel
            </a>
          ) : undefined
        }
      />
      <form method="get" className="kartu mb-4 flex flex-wrap items-end gap-3 p-4">
        <div>
          <label className="label" htmlFor="kelas">
            Kelas
          </label>
          <select id="kelas" name="kelas" className="input" defaultValue={kelas?.id}>
            {daftarKelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama}
              </option>
            ))}
          </select>
        </div>
        <div>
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
        <div>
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
          Belum ada sesi {LABEL_JENIS_UJIAN[jenis]} untuk {kelas.nama} pada {labelPeriode(periode)}.
        </div>
      ) : (
        <>
          {belumDikunci > 0 && (
            <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              {belumDikunci} dari {L.kolom.length} mapel belum dikunci guru, jadi nilainya masih bisa berubah.
            </p>
          )}
          <div className="kartu overflow-x-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama</th>
                  {L.kolom.map((k) => (
                    <th key={k.mapelId} className="text-center">
                      <div>{k.mapel}</div>
                      <div className="mt-1 font-normal">
                        {k.dikunci ? (
                          <span className="lencana bg-emerald-100 text-emerald-700">
                            <Lock className="h-3 w-3" /> Dikunci
                          </span>
                        ) : (
                          <span className={`lencana ${k.ditutup ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{statusKolom(k)}</span>
                        )}
                      </div>
                      {k.jumlahSesi > 1 && <div className="mt-1 text-[11px] font-normal text-slate-500">{k.jumlahSesi} sesi; dipakai yang terakhir</div>}
                    </th>
                  ))}
                  <th className="text-center">Rata-rata</th>
                </tr>
              </thead>
              <tbody>
                {L.baris.map((b) => (
                  <tr key={b.siswa.id} className="hover:bg-slate-50">
                    <td className="angka text-slate-500">{b.siswa.noUrut}</td>
                    <td>
                      <div className="font-semibold">{b.siswa.nama}</div>
                      <div className="font-mono text-xs text-slate-500">{b.siswa.nis}</div>
                    </td>
                    {b.sel.map((c, i) => (
                      <td key={L.kolom[i].mapelId} className="angka text-center">
                        <Sel c={c} dikunci={L.kolom[i].dikunci} />
                      </td>
                    ))}
                    <td className="angka text-center font-semibold">{b.rataRata != null ? angkaDesimal(b.rataRata) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            TH = tidak hadir · <span className="lencana bg-amber-100 text-amber-800">belum</span> = mengikuti ujian tetapi Nilai Akhir belum diisi · · = bukan peserta sesi mapel itu.
            Rata-rata dihitung dari nilai yang ada. Periode mengikuti tanggal sesi dan daftar periode semester di Pengaturan.
          </p>
        </>
      )}
    </>
  );
}
