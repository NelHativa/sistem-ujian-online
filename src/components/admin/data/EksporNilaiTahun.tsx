'use client';

import { Download } from 'lucide-react';
import { useState } from 'react';

/** Pilih tahun ajaran, lalu unduh seluruh nilainya. */
export function EksporNilaiTahun({ tahun }: { tahun: { tahunAjaran: string; jumlahSesi: number }[] }) {
  const [pilihan, setPilihan] = useState((tahun.find((t) => t.jumlahSesi > 0) ?? tahun[0])?.tahunAjaran ?? '');
  if (!pilihan) return <p className="text-sm text-slate-600">Belum ada tahun ajaran maupun sesi ujian.</p>;
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div>
        <label className="label" htmlFor="tahun-ekspor">
          Tahun ajaran
        </label>
        <select id="tahun-ekspor" className="input sm:w-60" value={pilihan} onChange={(e) => setPilihan(e.target.value)}>
          {tahun.map((t) => (
            <option key={t.tahunAjaran} value={t.tahunAjaran}>
              {t.tahunAjaran} ({t.jumlahSesi} sesi)
            </option>
          ))}
        </select>
      </div>
      <a href={`/api/admin/ekspor-nilai?tahun=${encodeURIComponent(pilihan)}`} className="btn-emas" download>
        <Download className="h-4 w-4" /> Ekspor nilai
      </a>
    </div>
  );
}
