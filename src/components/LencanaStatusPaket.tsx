import { AlertTriangle, BadgeCheck, PencilLine } from 'lucide-react';

/**
 * Status paket soal: segel hijau untuk Final. `mendesak` dipakai halaman admin, tempat paket Draf berarti sesi yang sudah
 * dijadwalkan belum bisa berjalan; di halaman guru Draf hanya berarti masih dikerjakan.
 */
export function LencanaStatusPaket({ status, mendesak = false }: { status: string; mendesak?: boolean }) {
  if (status === 'FINAL')
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-emerald-700">
        <BadgeCheck className="h-5 w-5 shrink-0 fill-emerald-600 stroke-white" /> Final
      </span>
    );
  const Ikon = mendesak ? AlertTriangle : PencilLine;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold ${mendesak ? 'text-rose-700' : 'text-amber-800'}`}>
      <Ikon className="h-4 w-4 shrink-0" /> Draf
    </span>
  );
}
