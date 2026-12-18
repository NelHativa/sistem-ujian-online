import { AlertTriangle } from 'lucide-react';

/** Peringatan bentrok jadwal (Raka #11). Bukan kesalahan: sesi tetap dapat disimpan. `status`: umumkan ke pembaca layar (hanya untuk satu kotak, bukan satu per baris tabel). */
export function PeringatanBentrok({ daftar, status = false, id }: { daftar: string[]; status?: boolean; id?: string }) {
  if (!daftar.length) return null;
  return (
    <div id={id} className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" role={status ? 'status' : undefined}>
      <p className="mb-1 flex items-center gap-1.5 font-semibold">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Periksa jadwal ini
      </p>
      <ul className="list-disc space-y-0.5 pl-5">
        {daftar.map((p, i) => (
          <li key={i}>{p}</li>
        ))}
      </ul>
    </div>
  );
}
