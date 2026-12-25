'use client';

import { CheckCircle2, Copy, Loader2, Plus, Save, SearchCheck, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { kirimJson } from '@/components/kirimData';
import { BATAS_RUANG } from '@/lib/beritaAcara';
import { labelPaket } from '@/lib/labelPaket';
import { GuruPilihan } from './PilihPengawas';
import { PeringatanBentrok } from './PeringatanBentrok';

type Kelas = { id: number; nama: string; tingkat: string; jumlah: number; grupId: number };
type Paket = { id: number; judul: string; tingkat: string; status: string; guru: string; soal: number };
type Baris = { kunci: number; paketId: number; kelasIds: number[]; tanggal: string; jamMulai: string; jamSelesai: string; batas: string; ruang: string; pengawasIds: number[] };
type HasilBaris = { galat: string | null; peringatan: string[] };
type BalasanPeriksa = { baris: HasilBaris[]; sidik?: string };

/** Sama dengan `MAKS_BARIS_MASSAL` di server (src/lib/sesiMassal.ts, yang tidak diimpor karena memuat kode server). */
const MAKS_BARIS = 50;

/** Pilihan banyak dalam satu sel tabel: lipatan yang membuka daftar centang di tempat (tidak melayang, supaya tidak terpotong tabel yang bisa digeser). */
function PilihBanyak<T extends { id: number }>({ judul, kosong, daftar, pilih, label, nonaktif, onUbah, ket }: { ket?: string; judul: string; kosong: string; daftar: T[]; pilih: number[]; label: (x: T) => string; nonaktif?: (x: T) => boolean; onUbah: (ids: number[]) => void }) {
  const terpilih = daftar.filter((x) => pilih.includes(x.id));
  return (
    <details className="min-w-44">
      <summary className="input cursor-pointer list-none truncate text-sm" aria-label={`${judul}: ${terpilih.length ? terpilih.map(label).join(', ') : kosong}`} aria-describedby={ket}>
        {terpilih.length ? terpilih.map(label).join(', ') : <span className="text-slate-400">{kosong}</span>}
      </summary>
      <div className="mt-1 max-h-48 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2">
        {daftar.map((x) => (
          <label key={x.id} className={`flex items-center gap-2 text-sm ${nonaktif?.(x) ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
            <input
              type="checkbox"
              className="h-4 w-4 accent-navy"
              disabled={nonaktif?.(x)}
              checked={pilih.includes(x.id)}
              onChange={(e) => onUbah(e.target.checked ? [...pilih, x.id] : pilih.filter((y) => y !== x.id))}
            />
            {label(x)}
          </label>
        ))}
        {!daftar.length && <p className="text-xs text-slate-500">Tidak ada pilihan.</p>}
      </div>
    </details>
  );
}

export function JadwalMassal({ kelas, paket, guru, tanggalAwal, batasDefault }: { kelas: Kelas[]; paket: Paket[]; guru: GuruPilihan[]; tanggalAwal: string; batasDefault: number }) {
  const baru = (kunci: number): Baris => ({ kunci, paketId: paket[0]?.id ?? 0, kelasIds: [], tanggal: tanggalAwal, jamMulai: '07:30', jamSelesai: '09:00', batas: String(batasDefault), ruang: '', pengawasIds: [] });
  const [baris, setBaris] = useState<Baris[]>([baru(1)]);
  const kunciBerikut = useRef(2);
  const [sidik, setSidik] = useState<string | null>(null);
  const [hasil, setHasil] = useState<HasilBaris[] | null>(null);
  const [diperiksa, setDiperiksa] = useState(false);
  const [proses, setProses] = useState<'periksa' | 'simpan' | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [selesai, setSelesai] = useState<string | null>(null);
  const [setuju, setSetuju] = useState(false);

  const teksPaket = labelPaket(paket);
  const sibuk = proses !== null;
  const terkunci = sibuk || selesai !== null;
  const adaGalat = !!hasil?.some((h) => h.galat);
  const adaPeringatan = !!hasil?.some((h) => h.peringatan.length);

  /** Setiap perubahan isian membuat hasil pemeriksaan basi: harus diperiksa lagi sebelum simpan. */
  function ubahBaris(i: number, isi: Partial<Baris>) {
    setBaris((b) => b.map((x, j) => (j === i ? { ...x, ...isi } : x)));
    setDiperiksa(false);
    setSetuju(false);
  }
  /** Baris baru di akhir, atau salinan `dari` tepat di bawah baris asalnya. */
  function tambah(dari?: Baris) {
    if (baris.length >= MAKS_BARIS) return;
    setBaris((b) => {
      const salinan = { ...(dari ?? baru(0)), kunci: kunciBerikut.current++ };
      const letak = dari ? b.findIndex((x) => x.kunci === dari.kunci) + 1 : b.length;
      return [...b.slice(0, letak), salinan, ...b.slice(letak)];
    });
    // Nomor baris bergeser, jadi hasil pemeriksaan lama tidak lagi cocok dengan barisnya.
    setHasil(null);
    setDiperiksa(false);
    setSetuju(false);
  }
  function hapus(i: number) {
    setBaris((b) => b.filter((_, j) => j !== i));
    setDiperiksa(false);
    setSetuju(false);
    setHasil(null);
  }

  const badan = (simpan: boolean) => ({
    simpan,
    peringatanDiperiksa: setuju,
    sidikPeringatan: sidik,
    baris: baris.map((b) => ({ paketId: b.paketId, kelasIds: b.kelasIds, tanggal: b.tanggal, jamMulai: b.jamMulai, jamSelesai: b.jamSelesai, batasTerlambat: b.batas, ruang: b.ruang, pengawasIds: b.pengawasIds })),
  });

  async function periksa() {
    if (sibuk) return;
    setProses('periksa');
    setGalat(null);
    const r = await kirimJson<BalasanPeriksa>('/api/admin/sesi/massal', 'POST', badan(false));
    setProses(null);
    if (!r.ok) return setGalat(r.pesan);
    setHasil(r.isi.baris);
    setSidik(r.isi.sidik ?? null);
    setDiperiksa(true);
  }

  async function simpan() {
    // Tombol terkunci selama proses; server juga menolak jadwal ganda bila permintaan terkirim dua kali.
    if (sibuk) return;
    setProses('simpan');
    setGalat(null);
    const r = await kirimJson<{ jumlah: number }>('/api/admin/sesi/massal', 'POST', badan(true));
    setProses(null);
    if (r.ok) return setSelesai(`${r.isi.jumlah} sesi berhasil dibuat.`);
    // Penolakan server (400 ada baris salah, 409 jadwal ganda atau peringatan berubah) membawa hasil per baris yang terbaru: tampilkan, jangan hasil lama.
    const balasan = r.isi as Partial<BalasanPeriksa> | undefined;
    if (balasan?.baris) {
      setHasil(balasan.baris);
      setSidik(balasan.sidik ?? null);
      setDiperiksa(true);
      setSetuju(false);
    } else setDiperiksa(false);
    setGalat(
      r.hilang
        ? 'Balasan server tidak sampai. Sesi mungkin sudah tersimpan: buka Jadwal sesi dan periksa dulu. Bila Anda menekan Periksa lagi, jadwal yang sudah tersimpan akan ditandai sebagai jadwal ganda.'
        : r.pesan,
    );
  }

  return (
    <div className="space-y-4">
      <div className="kartu overflow-x-auto">
        <table className="tabel">
          <thead>
            <tr>
              <th>#</th>
              <th>Paket soal</th>
              <th>Kelas</th>
              <th>Tanggal</th>
              <th>Mulai</th>
              <th>Selesai</th>
              <th>Batas terlambat</th>
              <th>Ruang</th>
              <th>Pengawas</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {baris.map((b, i) => {
              const p = paket.find((x) => x.id === b.paketId);
              const kelasCocok = kelas.filter((k) => k.tingkat === p?.tingkat);
              const grupTerpilih = kelas.find((k) => b.kelasIds.includes(k.id))?.grupId;
              const h = hasil?.[i] ?? null;
              const idPesan = `pesan-baris-${b.kunci}`;
              return (
                <tr key={b.kunci} className="align-top">
                  <td className="pt-4 font-semibold text-slate-500">{i + 1}</td>
                  <td>
                    <select
                      className="input min-w-48"
                      aria-label={`Paket soal baris ${i + 1}`}
                      aria-describedby={h ? idPesan : undefined}
                      title={teksPaket.get(b.paketId)}
                      value={b.paketId}
                      disabled={terkunci}
                      onChange={(e) => ubahBaris(i, { paketId: Number(e.target.value), kelasIds: [] })}
                    >
                      {paket.map((x) => (
                        <option key={x.id} value={x.id}>
                          {teksPaket.get(x.id)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <fieldset disabled={terkunci}>
                      <PilihBanyak
                        ket={h ? idPesan : undefined}
                        judul={`Kelas baris ${i + 1}`}
                        kosong="Pilih kelas"
                        daftar={kelasCocok}
                        pilih={b.kelasIds}
                        label={(k) => k.nama}
                        nonaktif={(k) => grupTerpilih !== undefined && k.grupId !== grupTerpilih}
                        onUbah={(ids) => ubahBaris(i, { kelasIds: ids })}
                      />
                    </fieldset>
                  </td>
                  <td>
                    <input type="date" className="input" aria-label={`Tanggal baris ${i + 1}`} value={b.tanggal} disabled={terkunci} onChange={(e) => ubahBaris(i, { tanggal: e.target.value })} />
                  </td>
                  <td>
                    <input type="time" className="input" aria-label={`Jam mulai baris ${i + 1}`} value={b.jamMulai} disabled={terkunci} onChange={(e) => ubahBaris(i, { jamMulai: e.target.value })} />
                  </td>
                  <td>
                    <input type="time" className="input" aria-label={`Jam selesai baris ${i + 1}`} value={b.jamSelesai} disabled={terkunci} onChange={(e) => ubahBaris(i, { jamSelesai: e.target.value })} />
                  </td>
                  <td>
                    <input type="number" min={0} max={120} className="input w-24" aria-label={`Batas terlambat baris ${i + 1}`} value={b.batas} disabled={terkunci} onChange={(e) => ubahBaris(i, { batas: e.target.value })} />
                  </td>
                  <td>
                    <input className="input w-32" aria-label={`Ruang baris ${i + 1}`} value={b.ruang} maxLength={BATAS_RUANG} disabled={terkunci} onChange={(e) => ubahBaris(i, { ruang: e.target.value })} />
                  </td>
                  <td>
                    <fieldset disabled={terkunci}>
                      <PilihBanyak judul={`Pengawas baris ${i + 1}`} kosong="Tanpa pengawas" daftar={guru} pilih={b.pengawasIds} label={(g) => g.nama} onUbah={(ids) => ubahBaris(i, { pengawasIds: ids })} />
                    </fieldset>
                  </td>
                  <td className="whitespace-nowrap">
                    <button type="button" className="btn-garis px-2" title="Gandakan baris" aria-label={`Gandakan baris ${i + 1}`} disabled={terkunci || baris.length >= MAKS_BARIS} onClick={() => tambah(b)}>
                      <Copy className="h-4 w-4" />
                    </button>
                    <button type="button" className="btn-garis ml-1 px-2" title="Hapus baris" aria-label={`Hapus baris ${i + 1}`} disabled={terkunci || baris.length === 1} onClick={() => hapus(i)}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                    {h && (
                      <div id={idPesan} className={diperiksa ? '' : 'opacity-60'}>
                        {!diperiksa && <p className="mt-2 text-xs font-semibold text-amber-800">Hasil lama: perlu diperiksa ulang.</p>}
                        {h.galat && <p className="mt-2 max-w-64 whitespace-normal rounded-lg bg-rose-50 p-2 text-xs text-rose-700">Kesalahan: {h.galat}</p>}
                        {!h.galat && h.peringatan.length > 0 && (
                          <div className="mt-2 max-w-64 whitespace-normal">
                            <PeringatanBentrok daftar={h.peringatan} />
                          </div>
                        )}
                        {!h.galat && !h.peringatan.length && (
                          <span className="ml-2 inline-flex items-center gap-1 text-xs text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            <span className="sr-only">Baris ini sudah benar</span>
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="kartu space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-garis" disabled={terkunci || baris.length >= MAKS_BARIS} onClick={() => tambah()}>
            <Plus className="h-4 w-4" /> Tambah baris
          </button>
          {baris.length >= MAKS_BARIS && <span className="text-xs text-slate-500">Maksimal {MAKS_BARIS} baris.</span>}
        </div>
        {adaPeringatan && diperiksa && !adaGalat && (
          <label className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-navy" checked={setuju} disabled={terkunci} onChange={(e) => setSetuju(e.target.checked)} />
            Saya sudah memeriksa peringatan
          </label>
        )}
        {galat && <p className="rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700" role="alert">{galat}</p>}
        {/* Satu ringkasan untuk pembaca layar; pesan rinci per baris dikaitkan lewat aria-describedby. */}
        <p className="text-sm text-slate-700" aria-live="polite">
          {hasil && diperiksa
            ? `Hasil pemeriksaan: ${hasil.filter((h) => !h.galat).length} baris benar, ${hasil.filter((h) => h.galat).length} baris salah, ${hasil.filter((h) => h.peringatan.length).length} baris dengan peringatan.`
            : hasil
              ? 'Isian berubah sejak pemeriksaan terakhir. Periksa jadwal lagi sebelum menyimpan.'
              : ''}
        </p>
        {selesai && (
          <p className="rounded-lg bg-emerald-50 p-2.5 text-sm text-emerald-800">
            {selesai}{' '}
            <Link href="/admin/beranda" className="font-semibold underline">
              Lihat jadwal sesi
            </Link>
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-garis" onClick={periksa} disabled={terkunci}>
            {proses === 'periksa' ? <Loader2 className="h-4 w-4 animate-spin" /> : <SearchCheck className="h-4 w-4" />} Periksa jadwal
          </button>
          <button type="button" className="btn-primer" onClick={simpan} disabled={terkunci || !diperiksa || adaGalat || (adaPeringatan && !setuju)}>
            {proses === 'simpan' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan semua
          </button>
        </div>
      </div>
    </div>
  );
}
