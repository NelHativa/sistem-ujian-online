'use client';

import { FileText, Loader2, Lock, Printer, RefreshCw, Save } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import { BATAS_CATATAN, BATAS_RUANG, kelompokPerKelas, LABEL_STATUS_BA, RekapKehadiran } from '@/lib/beritaAcara';
import { AMBANG_PELANGGARAN_BERAT } from '@/lib/kunciLayar';

type Data = { status: 'BELUM' | 'DRAF' | 'FINAL'; ruang: string; catatan: string; finalAt: string | null; fase: string; rekap: RekapKehadiran };

/** Isian berita acara oleh pengawas: rekap kehadiran otomatis dari server, ruang & catatan kejadian diisi manual. */
export function FormBeritaAcara({ sesiId }: { sesiId: number }) {
  const [d, setD] = useState<Data | null>(null);
  const [ruang, setRuang] = useState('');
  const [catatan, setCatatan] = useState('');
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const [konfirmasi, setKonfirmasi] = useState(false);

  const muat = useCallback(
    async (isiForm: boolean) => {
      const r = await fetch(`/api/guru/mengawas/${sesiId}/berita-acara`, { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) return setPesan({ ok: false, teks: j.pesan ?? 'Gagal memuat berita acara.' });
      setD(j);
      if (isiForm) {
        setRuang(j.ruang);
        setCatatan(j.catatan);
      }
    },
    [sesiId],
  );

  useEffect(() => {
    muat(true);
  }, [muat]);

  async function simpan(final: boolean) {
    setProses(true);
    setPesan(null);
    try {
      const r = await fetch(`/api/guru/mengawas/${sesiId}/berita-acara`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ruang, catatan, final }),
      });
      const j = await r.json();
      setPesan({ ok: r.ok, teks: j.pesan ?? (r.ok ? 'Tersimpan.' : 'Gagal menyimpan.') });
      if (r.ok) setKonfirmasi(false);
      await muat(false);
    } finally {
      setProses(false);
    }
  }

  if (!d)
    return (
      <section className="kartu mt-4 flex items-center gap-2 p-4 text-slate-500">
        {pesan?.teks ?? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Memuat berita acara…
          </>
        )}
      </section>
    );

  const terkunci = d.status === 'FINAL';
  const bolehFinal = d.fase === 'DITUTUP' && !terkunci;
  const R = d.rekap;

  return (
    <section className="kartu mt-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <FileText className="h-5 w-5 text-navy" /> Berita acara
          <span className={`lencana ${terkunci ? 'bg-emerald-100 text-emerald-700' : d.status === 'DRAF' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
            {LABEL_STATUS_BA[d.status]}
          </span>
        </h2>
        <div className="flex gap-2">
          {!terkunci && (
            <button className="btn-garis btn-kecil" onClick={() => muat(false)} title="Hitung ulang rekap kehadiran">
              <RefreshCw className="h-3.5 w-3.5" /> Perbarui rekap
            </button>
          )}
          {d.status !== 'BELUM' && (
            <Link href={`/guru/mengawas/${sesiId}/cetak`} className="btn-garis btn-kecil">
              <Printer className="h-3.5 w-3.5" /> Cetak
            </Link>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[
          ['Terdaftar', R.terdaftar],
          ['Hadir', R.hadir],
          ['Terlambat', R.terlambat],
          [d.fase === 'DITUTUP' || terkunci ? 'Tidak hadir' : 'Belum masuk', d.fase === 'DITUTUP' || terkunci ? R.tidakHadir : R.belumMasuk + R.tidakHadir],
          [`≥ ${AMBANG_PELANGGARAN_BERAT} pelanggaran`, R.pelanggar],
        ].map(([l, n]) => (
          <div key={l as string} className="rounded-xl bg-slate-50 p-3">
            <div className="text-xs text-slate-500">{l}</div>
            <div className="angka font-heading text-xl font-bold">{n}</div>
          </div>
        ))}
      </div>
      {R.daftarTidakHadir.length > 0 && <DaftarTidakHadir siswa={R.daftarTidakHadir} />}

      <div className="mt-4 grid gap-4 sm:grid-cols-[240px_1fr]">
        <div>
          <label className="label" htmlFor="ba-ruang">
            Ruang ujian
          </label>
          <input id="ba-ruang" className="input" value={ruang} maxLength={BATAS_RUANG} onChange={(e) => setRuang(e.target.value)} disabled={terkunci} placeholder="mis. Ruang 07 / Lab Komputer" />
        </div>
        <div>
          <label className="label" htmlFor="ba-catatan">
            Catatan kejadian selama ujian
          </label>
          <textarea
            id="ba-catatan"
            className="input min-h-[120px] py-2"
            value={catatan}
            maxLength={BATAS_CATATAN}
            onChange={(e) => setCatatan(e.target.value)}
            disabled={terkunci}
            placeholder="Tuliskan kejadian penting: gangguan jaringan, siswa sakit, pelanggaran, dll. Kosongkan bila ujian berjalan tertib."
          />
        </div>
      </div>

      {pesan && <p className={`mt-3 rounded-lg p-2.5 text-sm ${pesan.ok ? 'bg-navy-light text-navy' : 'bg-rose-50 text-rose-700'}`}>{pesan.teks}</p>}

      {terkunci ? (
        <p className="mt-4 flex items-center gap-1.5 text-sm text-slate-600">
          <Lock className="h-4 w-4" /> Berita acara sudah final dan tidak dapat diubah.
        </p>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button className="btn-garis" onClick={() => simpan(false)} disabled={proses}>
            {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan draf
          </button>
          <button className="btn-primer" onClick={() => setKonfirmasi(true)} disabled={proses || !bolehFinal || !ruang.trim()}>
            <Lock className="h-4 w-4" /> Finalkan
          </button>
          {!bolehFinal && <span className="text-xs text-slate-500">Finalisasi tersedia setelah sesi ditutup.</span>}
          {bolehFinal && !ruang.trim() && <span className="text-xs text-slate-500">Isi ruang ujian untuk memfinalkan.</span>}
        </div>
      )}

      {konfirmasi && (
        <Modal label="Finalkan berita acara" onTutup={() => !proses && setKonfirmasi(false)}>
          <h3 className="text-lg font-bold">Finalkan berita acara?</h3>
          <p className="mt-2 text-sm text-slate-600">Setelah final, isi berita acara terkunci dan tidak dapat diubah lagi. Admin dapat melihat dan mencetaknya.</p>
          <div className="mt-5 flex gap-2">
            <button className="btn-garis flex-1" onClick={() => setKonfirmasi(false)} disabled={proses}>
              Batal
            </button>
            <button className="btn-primer flex-1" onClick={() => simpan(true)} disabled={proses}>
              {proses && <Loader2 className="h-4 w-4 animate-spin" />} Ya, finalkan
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}

/** Siswa tidak hadir per kelas, dengan nomor urut dan nama yang sejajar per kolom. */
function DaftarTidakHadir({ siswa }: { siswa: RekapKehadiran['daftarTidakHadir'] }) {
  return (
    <div className="mt-2 rounded-xl border border-slate-200 px-3 text-sm">
      <h3 className="pt-3 font-semibold">Siswa tidak hadir</h3>
      <div className="divide-y divide-slate-100">
        {kelompokPerKelas(siswa).map((k) => (
          <div key={k.kelas} className="grid gap-x-4 gap-y-1.5 py-3 sm:grid-cols-[6rem_minmax(0,1fr)]">
            <h4 className="flex items-baseline gap-2 font-sans font-semibold text-navy sm:block">
              {k.kelas} <span className="angka block text-xs font-normal text-slate-500">{k.siswa.length} siswa</span>
            </h4>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-x-4 gap-y-1">
              {k.siswa.map((s) => (
                <li key={s.noUrut} className="flex gap-2">
                  <span className="angka w-5 shrink-0 text-right text-slate-500">{s.noUrut}</span>
                  <span className="min-w-0">{s.nama}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
