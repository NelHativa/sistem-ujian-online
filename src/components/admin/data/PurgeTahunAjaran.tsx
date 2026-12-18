'use client';

import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { kirimJson } from '@/components/kirimData';
import { teksKonfirmasiPurge } from '@/lib/aturanPurge';
import { tanggalPendek } from '@/lib/format';
import type { HasilPurge, JumlahRincian, RingkasanPurge } from '@/lib/purgeTahunAjaran';
import { purgeBertahap, type HasilPurgeBertahap } from './purgeBertahap';

const angka = (n: number) => n.toLocaleString('id-ID');
const rincianJumlah = (j: JumlahRincian) =>
  `${angka(j.jawaban)} jawaban, ${angka(j.lampiran)} foto hitungan, ${angka(j.log)} catatan log, dan rincian koreksi ${angka(j.koreksi)} siswa dari ${angka(j.sesi)} sesi`;

/** Purge satu tahun ajaran: hitung dulu, centang, ketik teks konfirmasi, lalu hapus. Server memeriksa ulang semuanya. */
export function PurgeTahunAjaran({ tahun }: { tahun: string[] }) {
  // Sengaja tanpa pilihan bawaan: tahun ajaran yang dihapus harus dipilih sendiri.
  const [pilihan, setPilihan] = useState('');
  const [ringkasan, setRingkasan] = useState<RingkasanPurge | null>(null);
  const [sudahEkspor, setSudahEkspor] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState('');
  const [proses, setProses] = useState<'hitung' | 'hapus' | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [hasil, setHasil] = useState<HasilPurgeBertahap | null>(null);
  const [kemajuan, setKemajuan] = useState<{ selesai: number; total: number } | null>(null);

  function pilihTahun(baru: string) {
    setPilihan(baru);
    setRingkasan(null);
    setSudahEkspor(false);
    setKonfirmasi('');
    setPesan(null);
    setHasil(null);
  }

  async function hitung() {
    const tahunAjaran = pilihan;
    pilihTahun(tahunAjaran);
    setProses('hitung');
    const r = await kirimJson<RingkasanPurge>(`/api/admin/purge?tahun=${encodeURIComponent(tahunAjaran)}`, 'GET');
    setProses(null);
    if (r.ok) setRingkasan(r.isi);
    else setPesan(r.pesan);
  }

  async function hapus() {
    if (!ringkasan) return;
    const isi = { tahunAjaran: ringkasan.tahunAjaran, sudahEkspor, konfirmasi };
    const total = ringkasan.siap.sesi;
    setProses('hapus');
    setPesan(null);
    setHasil(null);
    setKemajuan({ selesai: 0, total });
    const r = await purgeBertahap(
      () => kirimJson<HasilPurge>('/api/admin/purge', 'POST', isi),
      (dihapus, sisa) => {
        setKemajuan({ selesai: dihapus.sesi, total: Math.max(total, dihapus.sesi + sisa.siap.sesi) });
        setRingkasan(sisa);
      },
    );
    setProses(null);
    setKemajuan(null);
    if (r.dihapus.sesi > 0 || r.pesan === null) setHasil(r);
    setPesan(r.pesan);
    setSudahEkspor(false);
    setKonfirmasi('');
  }

  const teks = ringkasan ? teksKonfirmasiPurge(ringkasan.tahunAjaran) : '';
  const adaSasaran = ringkasan !== null && ringkasan.alasanTolak === null && ringkasan.siap.sesi > 0;

  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <label className="label" htmlFor="tahun-purge">
            Tahun ajaran
          </label>
          <select id="tahun-purge" className="input sm:w-60" value={pilihan} disabled={proses !== null} onChange={(e) => pilihTahun(e.target.value)}>
            <option value="">Pilih tahun ajaran</option>
            {tahun.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="btn-garis" onClick={hitung} disabled={!pilihan || proses !== null}>
          {proses === 'hitung' && <Loader2 className="h-4 w-4 animate-spin" />} Hitung data
        </button>
      </div>

      {pesan && (
        <p role="alert" className="font-medium text-rose-700">
          {pesan}
        </p>
      )}

      {hasil && (
        <div role="status" className="space-y-1 rounded-lg bg-emerald-50 p-3 text-emerald-900">
          <p>Terhapus: {rincianJumlah(hasil.dihapus)}.</p>
          {hasil.fileGagal.length > 0 && (
            <p className="text-rose-700">
              {hasil.fileGagal.length} file foto gagal dihapus dari disk dan perlu dihapus manual di folder unggahan: {hasil.fileGagal.join(', ')}
            </p>
          )}
        </div>
      )}

      {ringkasan && (
        <div className="space-y-3">
          {ringkasan.alasanTolak ? (
            <p className="font-medium text-rose-700">{ringkasan.alasanTolak}</p>
          ) : ringkasan.siap.sesi > 0 ? (
            <p>
              Akan dihapus dari {ringkasan.tahunAjaran}: <strong>{rincianJumlah(ringkasan.siap)}</strong>.
              {ringkasan.rentang && (
                <>
                  {' '}
                  Sesi pertama {tanggalPendek(ringkasan.rentang.dari)}, sesi terakhir {tanggalPendek(ringkasan.rentang.sampai)}.
                </>
              )}
            </p>
          ) : (
            <p className="text-slate-600">Tidak ada sesi {ringkasan.tahunAjaran} yang rinciannya bisa dihapus.</p>
          )}
          {ringkasan.sudahDihapus > 0 && <p className="text-slate-600">{ringkasan.sudahDihapus} sesi sudah dihapus rinciannya sebelumnya.</p>}
          {ringkasan.dilewati.length > 0 && (
            <div>
              <p className="mb-2 font-semibold">Dilewati, datanya tidak dihapus:</p>
              <div className="max-h-80 overflow-auto">
                <table className="tabel">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Mapel</th>
                      <th>Kelas</th>
                      <th>Belum dinilai</th>
                      <th>Alasan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ringkasan.dilewati.map((d) => (
                      <tr key={d.sesiId}>
                        <td className="whitespace-nowrap">{tanggalPendek(d.mulai)}</td>
                        <td>
                          {d.mapel} <span className="text-xs text-slate-500">{d.jenis}</span>
                        </td>
                        <td>{d.kelas}</td>
                        <td className="angka">{d.belumDinilai}</td>
                        <td>{d.alasan}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {adaSasaran && (
        <div className="space-y-3 rounded-lg border border-rose-200 bg-rose-50 p-3">
          <p className="flex gap-2 text-rose-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Data yang dihapus tidak bisa dikembalikan, dan sistem belum punya backup otomatis. Minta pengelola server menyalin database dan folder unggahan lebih dulu (lihat docs/DEPLOY-VPS.md), misalnya
              dengan <code className="break-all font-mono text-xs">sudo -u postgres pg_dump -Fc ujian &gt; ujian-&lt;tanggal&gt;.dump</code>
            </span>
          </p>
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1" checked={sudahEkspor} disabled={proses !== null} onChange={(e) => setSudahEkspor(e.target.checked)} />
            Saya sudah mengekspor nilai tahun ajaran ini dan menyalin database
          </label>
          <div>
            <label className="label" htmlFor="konfirmasi-purge">
              Ketik <span className="font-mono font-bold">{teks}</span> untuk melanjutkan
            </label>
            <input id="konfirmasi-purge" className="input font-mono sm:w-72" autoComplete="off" value={konfirmasi} disabled={proses !== null} onChange={(e) => setKonfirmasi(e.target.value)} />
          </div>
          <button
            type="button"
            className="btn-bahaya"
            onClick={hapus}
            disabled={!sudahEkspor || konfirmasi !== teks || proses !== null}
          >
            {proses === 'hapus' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Hapus permanen
          </button>
          {kemajuan && (
            <p role="status" className="font-medium text-rose-900">
              Menghapus bertahap: {kemajuan.selesai} dari {kemajuan.total} sesi selesai. Jangan tutup halaman ini; bila terputus, penghapusan bisa dilanjutkan.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
