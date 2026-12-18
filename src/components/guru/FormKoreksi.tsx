'use client';

import { AlertTriangle, Calculator, Check, ChevronLeft, ChevronRight, CircleSlash, Loader2, Lock, Paperclip, Save, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { DaftarLampiran, type Lampiran, TombolLampiran } from '@/components/LampiranHitungan';
import { TeksKaya } from '@/components/TeksKaya';
import { kirimJson } from '@/components/kirimData';
import { srcGambar } from '@/components/ujian/TampilanSoal';
import { angkaDesimal, bacaAngkaDesimal, isianAngka, jam, LABEL_TIPE_SOAL, tanggalJam } from '@/lib/format';
import { pelanggaranBerat } from '@/lib/kunciLayar';
import { PESAN_FOTO_DIHAPUS } from '@/lib/retensi';

type Soal = {
  id: number;
  nomor: number;
  tipe: string;
  teks: string;
  bobot: number;
  gambar: string[];
  hitungan: boolean;
  pedoman: string | null;
  opsi: { id: number; teks: string; benar: boolean }[];
  isi: number | number[] | string | null;
  benar: boolean | null;
  /** Poin soal objektif dari skorSoal() di server (bisa pecahan bila skor sebagian PGK aktif); null untuk esai. */
  skor: number | null;
  /** Nomor soal ini di layar siswa (dan di kertas hitungannya) bila urutan soal diacak; null bila tidak diacak. */
  nomorSiswa: number | null;
};

type Props = {
  pesertaId: number;
  siswa: { nama: string; noUrut: number; kelas: string; nis: string };
  mapel: string;
  pelanggaran: number;
  /** Paket memakai skor sebagian PGK dan berisi soal PGK. */
  pgkParsial: boolean;
  soal: Soal[];
  poinEsaiAwal: Record<string, number>;
  nilaiAkhirAwal: number | null;
  catatanAwal: string;
  /** Nilai.updatedAt saat halaman dimuat (null bila belum ada); dikirim saat simpan agar tidak menimpa hasil koreksi per nomor. */
  versiNilai: string | null;
  /** Kunci nilai kelas (sesi induk); selama ada, form hanya-baca. */
  terkunci: { sejak: string; oleh: string } | null;
  /** Foto/PDF lembar hitungan yang diunggah siswa setelah kumpul. */
  lampiran: Lampiran[];
  /** Foto hitungan sesi ini sudah dihapus pembersihan admin (P3-08), jadi lampiran kosong bukan berarti siswa tidak mengunggah. */
  fotoDihapus: boolean;
  /** Batas unggah (ISO) bila siswa masih bisa menambah atau mengganti lampiran; null bila sudah lewat. */
  unggahSampai: string | null;
  sebelumnya: string | null;
  berikutnya: string | null;
  posisi: string;
};

/** Akses foto lembar hitungan langsung di samping jawaban soal hitungan, plus nomor soal itu di kertas siswa. */
function FotoHitunganSoal({ lampiran, fotoDihapus, nomor, nomorSiswa }: { lampiran: Lampiran[]; fotoDihapus: boolean; nomor: number; nomorSiswa: number | null }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {lampiran.length > 0 ? (
        <TombolLampiran lampiran={lampiran} label={`Lihat foto hitungan (${lampiran.length})`} />
      ) : (
        <span className="text-slate-500">{fotoDihapus ? PESAN_FOTO_DIHAPUS : 'Tidak ada foto hitungan.'}</span>
      )}
      {nomorSiswa != null && nomorSiswa !== nomor && <span className="text-xs text-slate-500">Di layar dan kertas siswa: soal no. {nomorSiswa}</span>}
    </div>
  );
}

export function FormKoreksi(p: Props) {
  const router = useRouter();
  const [poin, setPoin] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(p.poinEsaiAwal).map(([k, v]) => [k, isianAngka(v)])));
  const [nilaiAkhir, setNilaiAkhir] = useState(p.nilaiAkhirAwal != null ? String(p.nilaiAkhirAwal) : '');
  const [catatan, setCatatan] = useState(p.catatanAwal);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  const [versi, setVersi] = useState(p.versiNilai);

  const h = useMemo(() => {
    let total = 0;
    let obj = 0;
    let totObj = 0;
    let esai = 0;
    for (const s of p.soal) {
      total += s.bobot;
      if (s.tipe === 'ESAI') {
        const v = bacaAngkaDesimal(poin[s.id] ?? '');
        if (v !== null && Number.isFinite(v)) esai += Math.min(Math.max(v, 0), s.bobot);
      } else {
        totObj += s.bobot;
        obj += s.skor ?? 0;
      }
    }
    return { total, obj, totObj, esai, saran: total ? Math.round(((obj + esai) / total) * 100) : 0 };
  }, [p.soal, poin]);

  const adaHitungan = p.soal.some((s) => s.hitungan);

  const nilaiValid = nilaiAkhir === '' || /^\d+$/.test(nilaiAkhir.trim()) ? (nilaiAkhir === '' || Number(nilaiAkhir) <= 100 ? null : 'Nilai Akhir harus di antara 0 dan 100.') : 'Nilai Akhir harus bilangan bulat tanpa koma (0–100).';

  /** Isian poin esai yang tidak bisa dibaca sebagai angka 0..bobot (koma atau titik desimal boleh). */
  const poinSalah = (s: Soal) => {
    const v = bacaAngkaDesimal(poin[s.id] ?? '');
    return v !== null && (Number.isNaN(v) || v > s.bobot);
  };

  async function simpan() {
    setProses(true);
    setGalat(null);
    setPesan(null);
    // Isian rusak ditolak di sini; dulu terkirim sebagai null lalu tersimpan sebagai 0 oleh server.
    const salah = p.soal.find((s) => s.tipe === 'ESAI' && poinSalah(s));
    if (salah) {
      setProses(false);
      return setGalat(`Poin esai soal ${salah.nomor} harus angka 0–${salah.bobot}. Desimal boleh memakai koma, mis. 1,5.`);
    }
    const poinEsai: Record<string, number> = {};
    for (const s of p.soal) {
      const v = s.tipe === 'ESAI' ? bacaAngkaDesimal(poin[s.id] ?? '') : null;
      if (v !== null) poinEsai[s.id] = v;
    }
    const r = await kirimJson<{ versi?: string | null }>(`/api/guru/nilai/${p.pesertaId}`, 'PUT', { poinEsai, nilaiAkhir, catatan, versi });
    setProses(false);
    if (!r.ok) return setGalat(r.pesan);
    setVersi(r.isi.versi ?? null);
    setPesan('Nilai tersimpan.');
    router.refresh();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <section className="space-y-3">
        <div className="kartu p-4">
          <h1 className="text-xl font-bold">{p.siswa.nama}</h1>
          <p className="text-sm text-slate-600">
            No. {p.siswa.noUrut} · {p.siswa.kelas} · NIS <span className="font-mono">{p.siswa.nis}</span> · {p.mapel}
          </p>
          {p.pelanggaran > 0 && (
            <p className={`mt-2 inline-flex items-center gap-1 text-sm font-medium ${pelanggaranBerat(p.pelanggaran) ? 'text-rose-700' : 'text-amber-700'}`}>
              <AlertTriangle className="h-4 w-4" /> {p.pelanggaran} pelanggaran tercatat — lihat log untuk detail.
            </p>
          )}
          <p className="mt-2 text-xs text-slate-500">Soal dan opsi ditampilkan dalam urutan asli (bukan urutan acak siswa).</p>
          {p.pgkParsial && <p className="mt-1 text-xs text-slate-500">PG kompleks memakai skor sebagian: bobot × (benar dipilih − salah dipilih) ÷ jumlah kunci, minimal 0.</p>}
          {adaHitungan && (
            <div className="mt-3 border-t border-slate-100 pt-3">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <Paperclip className="h-4 w-4" /> Foto lembar hitungan{p.lampiran.length > 0 && ` (${p.lampiran.length})`}
              </h2>
              {p.lampiran.length > 0 ? (
                <div className="mt-2">
                  <DaftarLampiran lampiran={p.lampiran} />
                </div>
              ) : (
                <p className="mt-1 text-sm text-slate-500">
                  {p.fotoDihapus ? PESAN_FOTO_DIHAPUS : p.unggahSampai ? 'Belum ada.' : 'Siswa tidak mengunggah foto. Periksa kertas coretan bila dikumpulkan.'}
                </p>
              )}
              {p.unggahSampai && (
                <p className="mt-1 text-xs text-amber-700">Siswa masih bisa mengunggah atau mengganti foto sampai {jam(p.unggahSampai)} WIB. Muat ulang halaman untuk melihat yang terbaru.</p>
              )}
            </div>
          )}
        </div>
        {p.soal.map((s) => (
          <article key={s.id} className="kartu p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy font-heading text-sm font-bold text-white">{s.nomor}</span>
              <span className="lencana bg-slate-100 text-slate-700">{LABEL_TIPE_SOAL[s.tipe]}</span>
              <span className="lencana bg-slate-100 text-slate-700">Bobot {s.bobot}</span>
              {s.hitungan && (
                <span className="lencana bg-amber-100 text-amber-800">
                  <Calculator className="h-3 w-3" /> Hitungan
                </span>
              )}
              <span className="ml-auto">
                {s.benar === true && (
                  <span className="lencana bg-emerald-100 text-emerald-700">
                    <Check className="h-3.5 w-3.5" /> Benar · {s.bobot} poin
                  </span>
                )}
                {s.benar === false &&
                  (s.isi == null || (Array.isArray(s.isi) && !s.isi.length) ? (
                    <span className="lencana bg-slate-100 text-slate-600">
                      <CircleSlash className="h-3.5 w-3.5" /> Tidak dijawab
                    </span>
                  ) : s.skor ? (
                    <span className="lencana bg-amber-100 text-amber-800">
                      <Check className="h-3.5 w-3.5" /> Sebagian · {angkaDesimal(s.skor)} dari {s.bobot} poin
                    </span>
                  ) : (
                    <span className="lencana bg-rose-100 text-rose-700">
                      <X className="h-3.5 w-3.5" /> Salah · 0 poin
                    </span>
                  ))}
              </span>
            </div>
            <TeksKaya teks={s.teks} className="mt-3 whitespace-pre-wrap text-[15px]" />
            {s.gambar.map((g) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={g} src={srcGambar(g)} alt="" className="mt-2 max-h-48 rounded-lg border border-slate-200 bg-white" />
            ))}
            {s.tipe !== 'ESAI' ? (
              <ul className="mt-3 space-y-1.5">
                {s.opsi.map((o, i) => {
                  const dipilih = Array.isArray(s.isi) ? s.isi.includes(o.id) : s.isi === o.id;
                  return (
                    <li
                      key={o.id}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                        dipilih && o.benar ? 'border-emerald-300 bg-emerald-50' : dipilih ? 'border-rose-300 bg-rose-50' : o.benar ? 'border-emerald-200 border-dashed' : 'border-slate-200'
                      }`}
                    >
                      <span className="w-5 font-heading font-bold text-slate-500">{s.tipe === 'BS' ? '' : String.fromCharCode(65 + i)}</span>
                      <TeksKaya teks={o.teks} inline className="flex-1" />
                      {dipilih && <span className="lencana bg-slate-800 text-white">Jawaban siswa</span>}
                      {o.benar && <span className="lencana bg-emerald-600 text-white">Kunci</span>}
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {s.tipe !== 'ESAI' && s.hitungan && (
              <div className="mt-3">
                <FotoHitunganSoal lampiran={p.lampiran} fotoDihapus={p.fotoDihapus} nomor={s.nomor} nomorSiswa={s.nomorSiswa} />
              </div>
            )}
            {s.tipe === 'ESAI' && (
              <div className="mt-3 space-y-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Jawaban siswa</div>
                  <p className="whitespace-pre-wrap">{typeof s.isi === 'string' && s.isi.trim() ? s.isi : <em className="text-slate-400">Tidak dijawab</em>}</p>
                </div>
                {s.hitungan && <FotoHitunganSoal lampiran={p.lampiran} fotoDihapus={p.fotoDihapus} nomor={s.nomor} nomorSiswa={s.nomorSiswa} />}
                {s.pedoman && (
                  <div className="text-sm text-slate-600">
                    <strong>Pedoman:</strong>
                    <TeksKaya teks={s.pedoman} className="mt-0.5 whitespace-pre-wrap" />
                  </div>
                )}
                <label className="flex items-center gap-2 text-sm">
                  <span className="font-medium">Poin diperoleh</span>
                  <input
                    className={`input w-24 min-h-[40px] text-center angka ${poinSalah(s) ? 'border-rose-400 ring-2 ring-rose-200' : ''}`}
                    inputMode="decimal"
                    disabled={!!p.terkunci}
                    aria-invalid={poinSalah(s)}
                    value={poin[s.id] ?? ''}
                    onChange={(e) => setPoin((x) => ({ ...x, [s.id]: e.target.value.replace(/[^\d.,]/g, '') }))}
                    placeholder="0"
                  />
                  <span className="text-slate-500">dari {s.bobot}</span>
                </label>
              </div>
            )}
          </article>
        ))}
      </section>

      <aside>
        <div className="kartu sticky top-4 space-y-4 p-4">
          <div className="flex items-center justify-between">
            {p.sebelumnya ? (
              <Link href={p.sebelumnya} className="btn-garis btn-kecil" aria-label="Siswa sebelumnya">
                <ChevronLeft className="h-4 w-4" />
              </Link>
            ) : (
              <span />
            )}
            <span className="text-sm text-slate-500">Siswa {p.posisi}</span>
            {p.berikutnya ? (
              <Link href={p.berikutnya} className="btn-garis btn-kecil" aria-label="Siswa berikutnya">
                <ChevronRight className="h-4 w-4" />
              </Link>
            ) : (
              <span />
            )}
          </div>
          {p.terkunci && (
            <p className="flex gap-2 rounded-xl bg-slate-800 p-3 text-sm text-white">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" /> Nilai kelas ini dikunci sejak {tanggalJam(p.terkunci.sejak)} oleh {p.terkunci.oleh}. Untuk mengubah, buka kunci (dengan alasan) di daftar koreksi kelas.
            </p>
          )}
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-lg bg-slate-50 p-2.5">
              <dt className="text-xs text-slate-500">Skor objektif</dt>
              <dd className="angka font-heading text-lg font-bold">
                {angkaDesimal(h.obj)}/{h.totObj}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5">
              <dt className="text-xs text-slate-500">Poin esai</dt>
              <dd className="angka font-heading text-lg font-bold">
                {angkaDesimal(h.esai)}/{h.total - h.totObj}
              </dd>
            </div>
          </dl>
          <div className="rounded-xl bg-navy-light p-3">
            <div className="text-xs text-navy">Nilai saran (referensi)</div>
            <div className="flex items-end justify-between">
              <span className="angka font-heading text-3xl font-bold text-navy">{h.saran}</span>
              <button className="btn-garis btn-kecil" onClick={() => setNilaiAkhir(String(h.saran))} disabled={!!p.terkunci}>
                Pakai nilai saran
              </button>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              = pembulatan({angkaDesimal(h.obj + h.esai)} ÷ {h.total} × 100)
            </div>
          </div>
          <div>
            <label className="label" htmlFor="na">
              Nilai Akhir (resmi, bilangan bulat 0–100)
            </label>
            <input
              id="na"
              disabled={!!p.terkunci}
              className={`input text-center font-heading text-2xl font-bold angka ${nilaiValid ? 'border-rose-400 ring-2 ring-rose-200' : ''}`}
              value={nilaiAkhir}
              onChange={(e) => setNilaiAkhir(e.target.value)}
              inputMode="numeric"
              placeholder="—"
            />
            {nilaiValid && <p className="mt-1 text-xs font-medium text-rose-700">{nilaiValid}</p>}
          </div>
          <div>
            <label className="label" htmlFor="cat">
              Catatan (opsional)
            </label>
            <input id="cat" disabled={!!p.terkunci} className="input" value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="mis. kertas hitungan sudah dicek" />
          </div>
          {galat && <p className="rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{galat}</p>}
          {pesan && <p className="rounded-lg bg-emerald-50 p-2.5 text-sm text-emerald-700">{pesan}</p>}
          <button className="btn-primer w-full" onClick={simpan} disabled={proses || !!p.terkunci}>
            {proses ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan nilai
          </button>
          <p className="text-xs text-slate-500">Setiap perubahan nilai dicatat (siapa, kapan, nilai lama → baru). Nilai tidak pernah ditampilkan kepada siswa.</p>
        </div>
      </aside>
    </div>
  );
}
