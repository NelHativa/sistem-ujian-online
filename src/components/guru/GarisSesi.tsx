import { susunGarisSesi, type SesiGaris, type TitikSesi } from '@/lib/garisSesi';

function warnaTitik({ terdekat, selesai }: TitikSesi) {
  if (selesai) return `bg-slate-400 ${terdekat ? 'ring-4 ring-slate-200' : ''}`;
  return terdekat ? 'bg-navy ring-4 ring-navy/20' : 'border-2 border-navy bg-white';
}

/** Kolom "Sesi terjadwal" di beranda guru: satu titik per sesi, abu-abu bila sudah selesai dan bercincin untuk sesi terdekat. */
export function GarisSesi({ sesi }: { sesi: SesiGaris[] }) {
  const { sebelum, titik, sesudah } = susunGarisSesi(sesi);
  if (!titik.length) return <span className="text-slate-400">—</span>;
  return (
    <div className="flex items-start text-xs text-slate-600">
      {sebelum > 0 && <Sisa jumlah={sebelum} arah="sebelumnya" />}
      <ol className="isolate flex pt-1">
        {titik.map((t, i) => (
          <li key={t.id} title={t.keterangan} className="relative w-12 shrink-0 text-center">
            <span className="sr-only">{t.keterangan}</span>
            <span aria-hidden="true">
              {i > 0 && <span className="absolute right-1/2 top-[5px] -z-10 h-0.5 w-full bg-slate-200" />}
              <span className={`relative mx-auto block h-3 w-3 rounded-full ${warnaTitik(t)}`} />
              <span className={`angka mt-1.5 block whitespace-nowrap ${t.terdekat ? 'font-semibold text-slate-900' : ''}`}>
                {t.hari}
                {t.bulan && ` ${t.bulan}`}
              </span>
              {t.terdekat && <span className="angka block">{t.jam}</span>}
            </span>
          </li>
        ))}
      </ol>
      {sesudah > 0 && <Sisa jumlah={sesudah} arah="berikutnya" />}
    </div>
  );
}

function Sisa({ jumlah, arah }: { jumlah: number; arah: string }) {
  return (
    <span className="angka relative shrink-0 whitespace-nowrap font-semibold text-slate-500" title={`${jumlah} sesi ${arah}`}>
      +{jumlah}
      <span className="sr-only"> sesi {arah}</span>
    </span>
  );
}
