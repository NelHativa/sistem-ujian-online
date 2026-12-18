import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EksporNilaiTahun } from '@/components/admin/data/EksporNilaiTahun';
import { FormKenaikan } from '@/components/admin/data/FormKenaikan';
import { PurgeTahunAjaran } from '@/components/admin/data/PurgeTahunAjaran';
import { JudulHalaman } from '@/components/StafShell';
import { wajibAdmin } from '@/lib/auth';
import { daftarTahunAjaran } from '@/lib/keluargaSesi';

export const dynamic = 'force-dynamic';

/** Pergantian tahun ajaran (Raka #9): ekspor nilai, templat dan unggahan kenaikan kelas, lalu purge. Hanya Admin Utama. */
export default async function KenaikanKelas() {
  const { admin } = await wajibAdmin();
  if (admin.peran !== 'UTAMA') notFound();
  const tahun = await daftarTahunAjaran();
  return (
    <>
      <JudulHalaman
        judul="Kenaikan kelas"
        sub="Dikerjakan sekali di akhir tahun ajaran, berurutan dari langkah 1."
        aksi={
          <Link href="/admin/data" className="btn-garis">
            Kembali ke Data master
          </Link>
        }
      />
      <div className="max-w-4xl space-y-4">
        <section className="kartu space-y-3 p-5">
          <h2 className="font-bold">1. Ekspor nilai (dianjurkan)</h2>
          <div className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Simpan dulu seluruh nilai satu tahun ajaran sebelum mengubah kelas siswa. Berkasnya memuat Nilai Akhir semua siswa dengan kelas saat ujian.</p>
          </div>
          <EksporNilaiTahun tahun={tahun} />
        </section>

        <section className="kartu space-y-3 p-5">
          <h2 className="font-bold">2. Unduh templat</h2>
          <p className="text-sm text-slate-700">
            Berisi semua siswa aktif, urut kelas. Isi kolom <strong>Status siswa</strong> dan <strong>Kelas baru</strong> dari daftar pilihannya. Bila kelas tujuan belum ada, tambahkan dulu di{' '}
            <Link href="/admin/data?tab=kelas" className="text-navy underline">
              Data master
            </Link>
            .
          </p>
          <a href="/api/admin/kenaikan/templat" className="btn-garis inline-flex" download>
            Unduh templat Excel
          </a>
        </section>

        <section className="kartu space-y-3 p-5">
          <h2 className="font-bold">3. Unggah dan periksa</h2>
          <p className="text-sm text-slate-700">Pratinjau dulu. Data siswa baru berubah setelah Anda menekan tombol konfirmasi, semua baris sekaligus atau tidak sama sekali.</p>
          <FormKenaikan />
        </section>

        <section className="kartu space-y-3 border-rose-300 p-5">
          <h2 className="font-bold text-rose-700">4. Hapus rincian tahun ajaran lama (tidak bisa dibatalkan)</h2>
          <p className="text-sm text-slate-700">
            Terpisah dari kenaikan kelas, dan boleh dilakukan kapan saja setelah tahun ajarannya berakhir. Yang dihapus: jawaban siswa, foto lembar hitungan, log aktivitas sesi (termasuk riwayat
            perubahan nilai dan kunci nilai), serta poin esai dan catatan koreksi. Yang tetap disimpan: Nilai Akhir, kehadiran, data siswa, jadwal sesi, berita acara, dan paket soal.
          </p>
          <PurgeTahunAjaran tahun={tahun.map((t) => t.tahunAjaran)} />
        </section>
      </div>
    </>
  );
}
