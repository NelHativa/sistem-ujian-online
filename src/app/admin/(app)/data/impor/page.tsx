import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FormImpor } from '@/components/admin/data/FormImpor';
import { JudulHalaman } from '@/components/StafShell';
import { wajibAdmin } from '@/lib/auth';
import { KOLOM_IMPOR, type JenisImpor } from '@/lib/imporDataMaster';

export const dynamic = 'force-dynamic';

const JUDUL: Record<JenisImpor, string> = { siswa: 'Impor siswa dari Excel', guru: 'Impor guru dari Excel' };

export default async function ImporData({ searchParams }: { searchParams: Promise<{ jenis?: string }> }) {
  const { admin } = await wajibAdmin();
  const jenis: JenisImpor = (await searchParams).jenis === 'guru' ? 'guru' : 'siswa';
  if (jenis === 'guru' && admin.peran !== 'UTAMA') redirect('/admin/data');
  const kolom = KOLOM_IMPOR[jenis].map((k) => k.nama);

  return (
    <>
      <JudulHalaman
        judul={JUDUL[jenis]}
        sub="Menambah data baru dari berkas Excel. Data yang sudah ada tidak diubah."
        aksi={
          <Link href={`/admin/data?tab=${jenis}`} className="btn-garis">
            Kembali ke Data master
          </Link>
        }
      />

      <div className="kartu mb-4 space-y-3 p-5 text-sm text-slate-700">
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            Unduh templat, isi sheet <span className="font-semibold">Data</span> (satu baris per {jenis}), lalu simpan sebagai .xlsx. Urutan kolom: {kolom.join(', ')}.
          </li>
          <li>Berkas maksimal 2 MB dan 1000 baris data. Pratinjau dulu untuk melihat galat per baris.</li>
          <li>Impor hanya menambah data baru. Baris yang NIS, NISN, atau nomor induknya sudah ada dilaporkan sebagai galat, dan data lama tidak diubah.</li>
          <li>Simpan semua atau tidak sama sekali: bila ada satu baris bergalat, tidak ada yang disimpan.</li>
          {jenis === 'siswa' ? (
            <li>Password awal siswa adalah tanggal lahirnya (YYYYMMDD) dan tidak wajib diganti. Kelas tujuan harus berada dalam grup Anda.</li>
          ) : (
            <li>Password awal guru adalah tanggal lahirnya (YYYYMMDD), dan guru wajib menggantinya saat login pertama.</li>
          )}
        </ol>
        <a href={`/api/admin/impor/templat?jenis=${jenis}`} className="btn-garis inline-flex" download>
          Unduh template Excel
        </a>
      </div>

      <FormImpor jenis={jenis} kolom={kolom} />
    </>
  );
}
