/** Warna titik per jurusan. Jurusan diisi bebas di Data master, jadi selain IPA dan IPS memakai abu-abu. */
const WARNA_JURUSAN: Record<string, string> = { IPA: 'bg-blue-500', IPS: 'bg-emas' };

/** Paling banyak kelas dalam satu kolom sebelum daftarnya dibagi dua. */
const MAKS_SATU_KOLOM = 4;

/** Isi kolom Kelas di tabel sesi: satu kelas per baris dengan titik warna menurut jurusan, lalu ruang ujiannya. */
export function DaftarKelas({ kelas, ruang }: { kelas: { id: number; nama: string; jurusan: string }[]; ruang: string | null }) {
  const urut = [...kelas].sort((a, b) => a.nama.localeCompare(b.nama, 'id', { numeric: true }));
  const duaKolom = urut.length > MAKS_SATU_KOLOM;
  return (
    <>
      <ul
        className={duaKolom ? 'grid grid-flow-col justify-start gap-x-4' : undefined}
        style={duaKolom ? { gridTemplateRows: `repeat(${Math.ceil(urut.length / 2)}, auto)` } : undefined}
      >
        {urut.map((k) => (
          <li key={k.id} className="flex items-center gap-2 whitespace-nowrap leading-6">
            <span className={`h-2 w-2 shrink-0 rounded-full ${WARNA_JURUSAN[k.jurusan] ?? 'bg-slate-400'}`} aria-hidden="true" />
            {k.nama}
          </li>
        ))}
      </ul>
      {ruang && <div className="mt-0.5 text-xs text-slate-500">Ruang {ruang}</div>}
    </>
  );
}
