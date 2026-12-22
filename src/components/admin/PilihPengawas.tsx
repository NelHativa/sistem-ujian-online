'use client';

export type GuruPilihan = { id: number; nama: string; mapel: string };

/** Daftar centang guru pengawas sesi. Pengawas boleh guru mapel lain; ia hanya memantau, tidak mendapat akses soal. */
export function PilihPengawas({ guru, pilih, onUbah }: { guru: GuruPilihan[]; pilih: number[]; onUbah: (ids: number[]) => void }) {
  return (
    <div>
      <span className="label">Guru pengawas</span>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-2">
        {guru.map((g) => (
          <label key={g.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 ${pilih.includes(g.id) ? 'border-navy bg-navy-light' : 'border-slate-200'}`}>
            <input
              type="checkbox"
              className="h-4 w-4 accent-navy"
              checked={pilih.includes(g.id)}
              onChange={(e) => onUbah(e.target.checked ? [...pilih, g.id] : pilih.filter((y) => y !== g.id))}
            />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{g.nama}</span>
              <span className="block truncate text-xs text-slate-500">{g.mapel || 'Belum ada penugasan mengajar'}</span>
            </span>
          </label>
        ))}
        {!guru.length && <p className="text-sm text-slate-500">Belum ada data guru.</p>}
      </div>
    </div>
  );
}
