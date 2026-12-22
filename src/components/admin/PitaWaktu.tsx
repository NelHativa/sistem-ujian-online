/**
 * Pita waktu masuk dan kumpul satu sesi di Pantau: masuk awal, ujian, lalu toleransi setelah jam selesai.
 * Panjang ruas tidak berskala, karena 3 menit tidak akan terlihat di sebelah ujian 90 menit.
 * `edit` = menit jawaban masih bisa diubah, sudah dibatasi server paling lama sama dengan `kumpul`.
 */
export function PitaWaktu({ masukAwal, edit, kumpul }: { masukAwal: number; edit: number; kumpul: number }) {
  const adaMasukAwal = masukAwal > 0;
  const kolom = adaMasukAwal ? 'grid-cols-[1fr_1.1fr_2fr]' : 'grid-cols-[1.3fr_2fr]';
  return (
    <div className="mt-3 text-xs leading-snug text-slate-600">
      <div className={`grid gap-0.5 ${kolom}`} aria-hidden="true">
        {adaMasukAwal && <span className="h-6 rounded-l-full bg-blue-200" />}
        <span className={`grid h-6 place-items-center bg-navy font-heading font-semibold text-white ${adaMasukAwal ? '' : 'rounded-l-full'}`}>Ujian</span>
        <span className="flex gap-0.5 overflow-hidden rounded-r-full">
          {edit > 0 && <span className="flex-1 bg-emas" />}
          {edit < kumpul && <span className="flex-[1.4] bg-emas/35" />}
        </span>
      </div>
      <ul className={`mt-1.5 grid gap-x-0.5 ${kolom}`}>
        <li className="row-span-2">
          {adaMasukAwal ? (
            <>
              <Menit nilai={masukAwal} />
              <br /> masuk awal
            </>
          ) : (
            'Masuk tepat jam mulai'
          )}
        </li>
        <li className="[grid-column:-2]">
          {edit > 0 ? (
            <>
              <Menit nilai={edit} /> masih bisa ubah
            </>
          ) : (
            'Jawaban langsung terkunci'
          )}
        </li>
        <li className="[grid-column:-2]">
          <span className="mb-0.5 mt-1 block h-1.5 rounded-b border-x border-b border-slate-400" aria-hidden="true" />
          <Menit nilai={kumpul} /> kumpul
        </li>
      </ul>
    </div>
  );
}

function Menit({ nilai }: { nilai: number }) {
  return <strong className="angka font-semibold text-slate-900">{nilai} menit</strong>;
}
