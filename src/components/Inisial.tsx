import { inisial } from '@/lib/format';

/** Lingkaran kecil berisi inisial nama, pendamping nama guru. Hanya hiasan: namanya selalu ditulis di sebelahnya. */
export function Inisial({ nama }: { nama: string }) {
  return (
    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy-light text-[10px] font-bold leading-none text-navy" aria-hidden="true">
      {inisial(nama)}
    </span>
  );
}
