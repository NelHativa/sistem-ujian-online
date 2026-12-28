'use client';

import { Calculator, Check, Loader2, Lock, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { kirimData } from '@/components/kirimData';
import { DaftarLampiran, type Lampiran } from '@/components/LampiranHitungan';
import { TeksKaya } from '@/components/TeksKaya';
import { srcGambar } from '@/components/ujian/TampilanSoal';
import { bacaAngkaDesimal, isianAngka, tanggalJam } from '@/lib/format';
import { PESAN_FOTO_DIHAPUS } from '@/lib/retensi';

type Baris = {
  pesertaId: number;
  nama: string;
  noUrut: number;
  susulan: boolean;
  jawaban: string | null;
  poin: number | null;
  /** Alasan baris belum bisa dinilai (mis. sesi susulan belum ditutup); null bila bisa. */
  terkunci: string | null;
  hrefSiswa: string;
  /** Foto/PDF lembar hitungan siswa ini (hanya diisi untuk soal hitungan). */
  lampiran: Lampiran[];
  /** Foto hitungan sesi siswa ini sudah dihapus pembersihan admin (P3-08). */
  fotoDihapus: boolean;
  /** Nomor soal ini di layar/kertas siswa bila urutan soal diacak; null bila tidak diacak. */
  nomorSiswa: number | null;
};

type Props = {
  soal: { id: number; nomor: number; teks: string; gambar: string[]; bobot: number; hitungan: boolean; pedoman: string | null };
  baris: Baris[];
  /** Kunci nilai kelas; selama ada, semua kolom poin hanya-baca. */
  kunci: { sejak: string; oleh: string } | null;
};

/** Isian poin guru → angka (koma atau titik desimal); kosong = belum dinilai. */
function bacaPoin(teks: string, bobot: number): { ok: true; poin: number | null } | { ok: false; pesan: string } {
  const n = bacaAngkaDesimal(teks);
  if (n === null) return { ok: true, poin: null };
  if (Number.isNaN(n) || n > bobot) return { ok: false, pesan: `Isi angka 0–${bobot}. Desimal boleh memakai koma, mis. 1,5.` };
  return { ok: true, poin: n };
}

/**
 * Koreksi esai per nomor: satu soal, jawaban semua siswa sekelas. Poin tiap siswa disimpan sendiri-sendiri
 * (saat kolom ditinggalkan atau Enter) lewat PUT /api/guru/nilai/[pesertaId]/esai/[soalId], tanpa menyentuh soal lain.
 */
export function KoreksiPerNomor({ soal, baris, kunci }: Props) {
  const [isian, setIsian] = useState<Record<number, string>>(() => Object.fromEntries(baris.map((b) => [b.pesertaId, b.poin == null ? '' : isianAngka(b.poin)])));
  const [tersimpan, setTersimpan] = useState<Record<number, number | null>>(() => Object.fromEntries(baris.map((b) => [b.pesertaId, b.poin])));
  const [menyimpan, setMenyimpan] = useState<Record<number, boolean>>({});
  const [galat, setGalat] = useState<Record<number, string | null>>({});
  // Nama disembunyikan sejak awal supaya penilaian tidak terpengaruh siapa siswanya.
  const [tampilNama, setTampilNama] = useState(false);
  const bisaDinilai = baris.filter((b) => !b.terkunci);
  const sudah = bisaDinilai.filter((b) => tersimpan[b.pesertaId] != null).length;

  async function simpan(pesertaId: number) {
    const v = bacaPoin(isian[pesertaId] ?? '', soal.bobot);
    if (!v.ok) return setGalat((g) => ({ ...g, [pesertaId]: v.pesan }));
    const poin = v.poin;
    setGalat((g) => ({ ...g, [pesertaId]: null }));
    if (poin === tersimpan[pesertaId]) return;
    setMenyimpan((m) => ({ ...m, [pesertaId]: true }));
    const pesan = await kirimData(`/api/guru/nilai/${pesertaId}/esai/${soal.id}`, 'PUT', { poin });
    setMenyimpan((m) => ({ ...m, [pesertaId]: false }));
    if (pesan) return setGalat((g) => ({ ...g, [pesertaId]: pesan }));
    setTersimpan((t) => ({ ...t, [pesertaId]: poin }));
  }

  /** Enter: pindah ke kolom siswa berikutnya; berpindah fokus memicu simpan lewat onBlur. */
  function lanjut(pesertaId: number, el: HTMLInputElement) {
    const berikut = bisaDinilai[bisaDinilai.findIndex((b) => b.pesertaId === pesertaId) + 1];
    if (berikut) document.getElementById(`poin-${berikut.pesertaId}`)?.focus();
    else el.blur();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
      <aside className="kartu p-4 lg:sticky lg:top-4 lg:order-last">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy font-heading text-sm font-bold text-white">{soal.nomor}</span>
          <span className="lencana bg-slate-100 text-slate-700">Esai</span>
          <span className="lencana bg-slate-100 text-slate-700">Bobot {soal.bobot}</span>
          {soal.hitungan && (
            <span className="lencana bg-amber-100 text-amber-800">
              <Calculator className="h-3 w-3" /> Hitungan
            </span>
          )}
        </div>
        {soal.hitungan && <p className="mt-2 text-xs text-slate-500">Foto lembar hitungan tiap siswa tampil di bawah jawabannya. Klik untuk memperbesar.</p>}
        <TeksKaya teks={soal.teks} className="mt-3 whitespace-pre-wrap text-[15px]" />
        {soal.gambar.map((g) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={g} src={srcGambar(g)} alt="" className="mt-2 max-h-48 rounded-lg border border-slate-200 bg-white" />
        ))}
        {soal.pedoman && (
          <div className="mt-3 rounded-lg bg-slate-50 p-2.5 text-sm text-slate-600">
            <strong className="text-slate-800">Pedoman:</strong>
            <TeksKaya teks={soal.pedoman} className="mt-1 whitespace-pre-wrap" />
          </div>
        )}
        {kunci && (
          <p className="mt-4 flex gap-2 rounded-xl bg-slate-800 p-3 text-sm text-white">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" /> Nilai kelas ini dikunci sejak {tanggalJam(kunci.sejak)} oleh {kunci.oleh}. Buka kunci di daftar koreksi kelas untuk mengubah poin.
          </p>
        )}
        <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2 rounded-full bg-navy px-4 py-2 text-white shadow-lg lg:static lg:mt-4 lg:block lg:rounded-xl lg:bg-navy-light lg:p-3 lg:text-navy lg:shadow-none">
          <div className="text-xs">Sudah dinilai</div>
          <div className="angka font-heading text-lg font-bold lg:text-2xl">
            {sudah}/{bisaDinilai.length}
          </div>
        </div>
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-navy" checked={tampilNama} onChange={(e) => setTampilNama(e.target.checked)} />
          Tampilkan nama siswa saat menilai
        </label>
        <p className="mt-3 text-xs text-slate-500">
          Poin tersimpan otomatis saat kolom ditinggalkan atau Enter ditekan (Enter juga pindah ke siswa berikutnya). Kosongkan kolom untuk menandai belum dinilai. Nilai Akhir tetap
          diisi di halaman koreksi per siswa.
        </p>
      </aside>

      <section className="space-y-3 pb-16 lg:pb-0">
        {baris.map((b, i) => {
          const v = bacaPoin(isian[b.pesertaId] ?? '', soal.bobot);
          const belumDisimpan = !v.ok || v.poin !== tersimpan[b.pesertaId];
          return (
            <article key={b.pesertaId} className="kartu p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="angka flex h-8 min-w-[32px] items-center justify-center rounded-lg bg-slate-100 px-2 font-heading text-sm font-bold text-slate-600">
                  {tampilNama ? b.noUrut : i + 1}
                </span>
                <span className="font-semibold">{tampilNama ? b.nama : `Siswa ${i + 1}`}</span>
                {b.susulan && tampilNama && <span className="lencana bg-violet-100 text-violet-700">Susulan</span>}
                <span className="ml-auto text-xs">
                  {menyimpan[b.pesertaId] ? (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Menyimpan…
                    </span>
                  ) : galat[b.pesertaId] ? (
                    <span className="font-medium text-rose-700">{galat[b.pesertaId]}</span>
                  ) : b.terkunci ? null : belumDisimpan ? (
                    <span className="lencana bg-amber-100 text-amber-800">Belum disimpan</span>
                  ) : tersimpan[b.pesertaId] != null ? (
                    <span className="lencana bg-emerald-100 text-emerald-700">
                      <Check className="h-3.5 w-3.5" /> Tersimpan
                    </span>
                  ) : (
                    <span className="lencana bg-slate-100 text-slate-600">Belum dinilai</span>
                  )}
                </span>
              </div>
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                {b.jawaban?.trim() ? <p className="whitespace-pre-wrap">{b.jawaban}</p> : <em className="text-slate-400">Tidak dijawab</em>}
              </div>
              {soal.hitungan && (
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  {b.lampiran.length > 0 ? <DaftarLampiran lampiran={b.lampiran} kecil /> : <span className="text-xs text-slate-500">{b.fotoDihapus ? PESAN_FOTO_DIHAPUS : 'Tidak ada foto hitungan.'}</span>}
                  {b.nomorSiswa != null && b.nomorSiswa !== soal.nomor && <span className="text-xs text-slate-500">Di layar dan kertas siswa: soal no. {b.nomorSiswa}</span>}
                </div>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <label htmlFor={`poin-${b.pesertaId}`} className="font-medium">
                  Poin
                </label>
                <input
                  id={`poin-${b.pesertaId}`}
                  className="input w-24 min-h-[40px] text-center angka"
                  inputMode="decimal"
                  autoComplete="off"
                  value={isian[b.pesertaId] ?? ''}
                  disabled={!!b.terkunci || !!kunci}
                  onChange={(e) => setIsian((x) => ({ ...x, [b.pesertaId]: e.target.value.replace(/[^\d.,]/g, '') }))}
                  onBlur={() => simpan(b.pesertaId)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    e.preventDefault();
                    lanjut(b.pesertaId, e.currentTarget);
                  }}
                  placeholder="—"
                />
                <span className="text-slate-500">dari {soal.bobot}</span>
                <Link href={b.hrefSiswa} className="btn-garis btn-kecil ml-auto">
                  <Pencil className="h-3.5 w-3.5" /> Koreksi siswa ini
                </Link>
              </div>
              {b.terkunci && <p className="mt-2 text-xs text-slate-500">{b.terkunci}</p>}
            </article>
          );
        })}
        {!baris.length && <div className="kartu p-10 text-center text-slate-500">Belum ada siswa di kelas ini yang mengikuti ujian.</div>}
      </section>
    </div>
  );
}
