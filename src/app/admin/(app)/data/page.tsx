import type { Prisma, StatusSiswa } from '@prisma/client';
import { AksiAkunAdmin, TombolFormAdmin } from '@/components/admin/data/FormAdmin';
import { TombolFormGrup } from '@/components/admin/data/FormGrup';
import { TombolFormGuru } from '@/components/admin/data/FormGuru';
import { TombolFormKelas } from '@/components/admin/data/FormKelas';
import { TombolFormMapel } from '@/components/admin/data/FormMapel';
import { TombolPenugasan } from '@/components/admin/data/FormPenugasan';
import { TombolFormSiswa } from '@/components/admin/data/FormSiswa';
import { PembungkusPasswordSiswa, SelPasswordSiswa, TombolTampilPassword } from '@/components/admin/data/PasswordSiswa';
import { TombolHapus } from '@/components/admin/data/TombolHapus';
import { TombolResetPassword } from '@/components/admin/TombolResetPassword';
import { JudulHalaman } from '@/components/StafShell';
import { wajibAdmin } from '@/lib/auth';
import { DAFTAR_STATUS_SISWA, esStatusSiswa, LABEL_STATUS_SISWA } from '@/lib/dataMasterTampilan';
import { prisma } from '@/lib/db';
import { getPengaturan } from '@/lib/settings';

export const dynamic = 'force-dynamic';

const UKURAN_HALAMAN = 50;

const WARNA_STATUS: Record<StatusSiswa, string> = {
  AKTIF: 'bg-emerald-100 text-emerald-700',
  PINDAH: 'bg-amber-100 text-amber-800',
  KELUAR: 'bg-slate-200 text-slate-700',
  LULUS: 'bg-sky-100 text-sky-800',
};

type ParamData = { tab?: string; q?: string; kelas?: string; status?: string; hal?: string };

type FilterSiswa = { q: string; kelas: number | null; status: StatusSiswa | null };

export default async function DataMaster({ searchParams }: { searchParams: Promise<ParamData> }) {
  const { admin, grupIds } = await wajibAdmin();
  const { gantiPasswordAktif } = await getPengaturan();
  const sp = await searchParams;
  const utama = admin.peran === 'UTAMA';
  const resetGuru = gantiPasswordAktif && utama;

  const kelas = await prisma.kelas.findMany({ where: { grupId: { in: grupIds } }, include: { grup: true, _count: { select: { siswa: true } } }, orderBy: { nama: 'asc' } });
  const kelasIds = kelas.map((k) => k.id);
  const grup = await prisma.grupKelas.findMany({ where: { id: { in: grupIds } }, include: { _count: { select: { kelas: true, admins: true } } }, orderBy: { nama: 'asc' } });
  const kelasPilihan = kelas.map((k) => ({ id: k.id, nama: k.nama }));
  const grupPilihan = grup.map((g) => ({ id: g.id, nama: g.nama }));

  const [jumlahSiswa, jumlahGuru, daftarMapel, jumlahAdmin] = await Promise.all([
    prisma.siswa.count({ where: { kelasId: { in: kelasIds } } }),
    prisma.guru.count(),
    prisma.mapel.findMany({ include: { _count: { select: { paket: true, penugasan: true } } }, orderBy: { nama: 'asc' } }),
    utama ? prisma.admin.count() : 0,
  ]);
  const mapelPilihan = daftarMapel.map((m) => ({ id: m.id, nama: m.nama }));
  const tabs: [string, string][] = [
    ['siswa', `Siswa (${jumlahSiswa})`],
    ['guru', `Guru (${jumlahGuru})`],
  ];
  if (utama) tabs.push(['mapel', `Mapel (${daftarMapel.length})`]);
  tabs.push(['kelas', `Kelas (${kelas.length})`]);
  if (utama) tabs.push(['grup', `Grup kelas (${grup.length})`]);
  if (utama) tabs.push(['admin', `Admin (${jumlahAdmin})`]);
  const tab = tabs.find(([k]) => k === sp.tab)?.[0] ?? 'siswa';

  const filter = filterSiswaDari(sp, kelasIds);
  const siswa = tab === 'siswa' ? await ambilSiswa(filter, kelasIds, Math.floor(Number(sp.hal)) || 1) : null;
  const guru = tab === 'guru' ? await prisma.guru.findMany({ include: { penugasan: { include: { mapel: true, kelas: true } }, _count: { select: { paket: true, penugasan: true, mengawas: true } } }, orderBy: { nama: 'asc' } }) : [];
  // Akun admin: tanpa passwordHash. Hanya Admin Utama.
  const daftarAdmin =
    tab === 'admin' && utama
      ? await prisma.admin.findMany({
          select: { id: true, username: true, nama: true, peran: true, aktif: true, harusGantiPassword: true, grup: { select: { grupId: true, grup: { select: { nama: true } } } } },
          orderBy: { username: 'asc' },
        })
      : [];
  const adaFilter = filter.q !== '' || filter.kelas !== null || filter.status !== null;

  return (
    <>
      <JudulHalaman judul="Data master" sub="Data siswa, guru, kelas, dan grup kelas. Password siswa tersembunyi sampai Anda menekan Tampilkan password, dan password guru tampil apa adanya, jadi jaga layar ini dari siswa." />
      <div className="mb-3 flex flex-wrap gap-1">
        {tabs.map(([k, l]) => (
          <a key={k} href={`?tab=${k}`} className={`btn btn-kecil ${tab === k ? 'bg-navy text-white' : 'border border-slate-300 bg-white text-slate-700'}`}>
            {l}
          </a>
        ))}
      </div>

      {siswa && (
        <PembungkusPasswordSiswa ids={siswa.rows.map((s) => s.id)}>
        <div className="kartu">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 p-3">
            <form method="get" className="flex flex-wrap items-end gap-2 lg:grow">
              <input type="hidden" name="tab" value="siswa" />
              <div className="min-w-[14rem] flex-1">
                <label className="label" htmlFor="cari-siswa">
                  Cari
                </label>
                <input id="cari-siswa" name="q" defaultValue={filter.q} placeholder="Nama, NIS, atau NISN" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="filter-kelas">
                  Kelas
                </label>
                <select id="filter-kelas" name="kelas" defaultValue={filter.kelas ?? ''} className="input sm:w-44">
                  <option value="">Semua kelas</option>
                  {kelasPilihan.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="filter-status">
                  Status
                </label>
                <select id="filter-status" name="status" defaultValue={filter.status ?? ''} className="input sm:w-40">
                  <option value="">Semua status</option>
                  {DAFTAR_STATUS_SISWA.map((s) => (
                    <option key={s} value={s}>
                      {LABEL_STATUS_SISWA[s]}
                    </option>
                  ))}
                </select>
              </div>
              <button className="btn-primer">Cari</button>
              {adaFilter && (
                <a href="?tab=siswa" className="btn-garis">
                  Atur ulang
                </a>
              )}
            </form>
            <div className="flex flex-wrap items-center gap-2">
              {filter.kelas !== null && (
                <a href={`/admin/data/kartu?kelas=${filter.kelas}`} className="btn-garis">
                  Kartu peserta
                </a>
              )}
              <TombolTampilPassword />
              <a href="/admin/data/impor?jenis=siswa" className="btn-garis">
                Impor Excel
              </a>
              {utama && (
                <a href="/admin/data/kenaikan" className="btn-garis">
                  Kenaikan kelas
                </a>
              )}
              <TombolFormSiswa kelas={kelasPilihan} />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Kelas</th>
                  <th>No. Urut</th>
                  <th>NIS</th>
                  <th>NISN</th>
                  <th>Nama</th>
                  <th>L/P</th>
                  <th>Tgl lahir</th>
                  <th>Username</th>
                  <th>Password</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {siswa.rows.map((s) => (
                  <tr key={s.id}>
                    <td>{s.kelas.nama}</td>
                    <td className="angka">{s.noUrut}</td>
                    <td className="font-mono text-sm">{s.nis}</td>
                    <td className="font-mono text-sm">{s.nisn ?? <span className="text-slate-400">— (login pakai NIS)</span>}</td>
                    <td className="font-semibold">{s.nama}</td>
                    <td>{s.jk}</td>
                    <td className="font-mono text-sm">{`${s.tglLahir.slice(6)}-${s.tglLahir.slice(4, 6)}-${s.tglLahir.slice(0, 4)}`}</td>
                    <td className="font-mono text-sm">{s.nisn ?? s.nis}</td>
                    <td className="font-mono">
                      <SelPasswordSiswa id={s.id} tercatat={s.passwordTeks !== null} />
                    </td>
                    <td>
                      <span className={`lencana ${WARNA_STATUS[s.status]}`}>{LABEL_STATUS_SISWA[s.status]}</span>
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <TombolFormSiswa
                          siswa={{ id: s.id, nis: s.nis, nisn: s.nisn, nama: s.nama, tglLahir: s.tglLahir, jk: s.jk, noUrut: s.noUrut, kelasId: s.kelasId, status: s.status }}
                          kelas={kelasPilihan}
                        />
                        {gantiPasswordAktif && <TombolResetPassword tipe="SISWA" id={s.id} nama={s.nama} />}
                        {s._count.peserta === 0 ? (
                          <TombolHapus url={`/api/admin/siswa/${s.id}`} nama={s.nama} jenis="siswa" />
                        ) : (
                          <span className="text-xs text-slate-500">Sudah ikut ujian</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {siswa.rows.length === 0 && (
                  <tr>
                    <td colSpan={11} className="text-center text-slate-500">
                      Tidak ada siswa yang cocok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 p-3 text-sm text-slate-600">
            <span>{siswa.total === 0 ? 'Belum ada data' : `${(siswa.hal - 1) * UKURAN_HALAMAN + 1}–${Math.min(siswa.hal * UKURAN_HALAMAN, siswa.total)} dari ${siswa.total} siswa`}</span>
            <div className="flex gap-1">
              {siswa.hal > 1 && (
                <a className="btn-garis btn-kecil" href={urlSiswa(filter, siswa.hal - 1)}>
                  Sebelumnya
                </a>
              )}
              {siswa.hal < siswa.halamanAkhir && (
                <a className="btn-garis btn-kecil" href={urlSiswa(filter, siswa.hal + 1)}>
                  Berikutnya
                </a>
              )}
            </div>
          </div>
        </div>
        </PembungkusPasswordSiswa>
      )}

      {tab === 'guru' && (
        <div className="kartu">
          {utama && (
            <div className="flex flex-wrap justify-end gap-2 border-b border-slate-200 p-3">
              <a href="/admin/data/impor?jenis=guru" className="btn-garis">
                Impor Excel
              </a>
              <TombolFormGuru />
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Jenis nomor</th>
                  <th>Nomor induk</th>
                  <th>Penugasan</th>
                  {utama && <th>Password</th>}
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {guru.map((g) => (
                  <tr key={g.id}>
                    <td className="font-semibold">{g.nama}</td>
                    <td>{g.jenisNomor}</td>
                    <td className="font-mono text-sm">{g.nomorInduk}</td>
                    <td className="text-sm">{g.penugasan.map((p) => `${p.mapel.nama} ${p.kelas.nama}`).join(', ')}</td>
                    {utama && <td className="font-mono">{g.passwordTeks ?? <span className="text-slate-400">belum tercatat</span>}</td>}
                    <td>
                      <span className={`lencana ${g.aktif ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>{g.aktif ? 'Aktif' : 'Nonaktif'}</span>
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <TombolPenugasan
                          guru={{ id: g.id, nama: g.nama }}
                          penugasan={g.penugasan.map((p) => ({ id: p.id, mapel: p.mapel.nama, kelas: p.kelas.nama, bisaHapus: kelasIds.includes(p.kelasId) }))}
                          mapel={mapelPilihan}
                          kelas={kelasPilihan}
                        />
                        {utama && (
                          <TombolFormGuru guru={{ id: g.id, nomorInduk: g.nomorInduk, jenisNomor: g.jenisNomor, nama: g.nama, tglLahir: g.tglLahir, aktif: g.aktif }} />
                        )}
                        {resetGuru && <TombolResetPassword tipe="GURU" id={g.id} nama={g.nama} />}
                        {utama &&
                          (g._count.paket + g._count.penugasan + g._count.mengawas === 0 ? (
                            <TombolHapus url={`/api/admin/guru/${g.id}`} nama={g.nama} jenis="guru" />
                          ) : (
                            <span className="text-xs text-slate-500">Masih terkait data</span>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
                {guru.length === 0 && (
                  <tr>
                    <td colSpan={utama ? 7 : 6} className="text-center text-slate-500">
                      Belum ada guru.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'mapel' && (
        <div className="kartu">
          <div className="flex justify-end border-b border-slate-200 p-3">
            <TombolFormMapel />
          </div>
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Mata pelajaran</th>
                  <th>Jumlah paket</th>
                  <th>Jumlah penugasan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {daftarMapel.map((m) => (
                  <tr key={m.id}>
                    <td className="font-semibold">{m.nama}</td>
                    <td className="angka">{m._count.paket}</td>
                    <td className="angka">{m._count.penugasan}</td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <TombolFormMapel mapel={{ id: m.id, nama: m.nama }} />
                        {m._count.paket + m._count.penugasan === 0 ? (
                          <TombolHapus url={`/api/admin/mapel/${m.id}`} nama={m.nama} jenis="mapel" />
                        ) : (
                          <span className="text-xs text-slate-500">Masih terkait data</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {daftarMapel.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-slate-500">
                      Belum ada mata pelajaran.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'kelas' && (
        <div className="kartu">
          <div className="flex justify-end border-b border-slate-200 p-3">
            <TombolFormKelas grup={grupPilihan} />
          </div>
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Kelas</th>
                  <th>Tingkat</th>
                  <th>Jurusan</th>
                  <th>Grup</th>
                  <th>Jumlah siswa</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {kelas.map((k) => (
                  <tr key={k.id}>
                    <td className="font-semibold">{k.nama}</td>
                    <td>{k.tingkat}</td>
                    <td>{k.jurusan}</td>
                    <td>{k.grup.nama}</td>
                    <td className="angka">{k._count.siswa}</td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <TombolFormKelas kelas={{ id: k.id, nama: k.nama, tingkat: k.tingkat, jurusan: k.jurusan, nomor: k.nomor, grupId: k.grupId }} grup={grupPilihan} />
                        <a href={`/admin/data/kartu?kelas=${k.id}`} className="btn-garis btn-kecil">
                          Kartu peserta
                        </a>
                        <TombolHapus url={`/api/admin/kelas/${k.id}`} nama={k.nama} jenis="kelas" />
                      </div>
                    </td>
                  </tr>
                ))}
                {kelas.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center text-slate-500">
                      Belum ada kelas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'grup' && (
        <div className="kartu">
          <div className="flex justify-end border-b border-slate-200 p-3">
            <TombolFormGrup />
          </div>
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Nama grup</th>
                  <th>Jumlah kelas</th>
                  <th>Jumlah admin</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {grup.map((g) => (
                  <tr key={g.id}>
                    <td className="font-semibold">{g.nama}</td>
                    <td className="angka">{g._count.kelas}</td>
                    <td className="angka">{g._count.admins}</td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <TombolFormGrup grup={{ id: g.id, nama: g.nama }} />
                        <TombolHapus url={`/api/admin/grup/${g.id}`} nama={g.nama} jenis="grup kelas" />
                      </div>
                    </td>
                  </tr>
                ))}
                {grup.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-slate-500">
                      Belum ada grup kelas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'admin' && utama && (
        <div className="kartu">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-3">
            <p className="text-sm text-slate-600">Password awal dan hasil reset dibuat acak oleh sistem, tampil sekali, dan wajib diganti saat login.</p>
            <TombolFormAdmin grup={grupPilihan} />
          </div>
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Nama</th>
                  <th>Peran</th>
                  <th>Grup</th>
                  <th>Status</th>
                  <th>Wajib ganti password</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {daftarAdmin.map((ad) => {
                  const diriSendiri = ad.id === admin.id;
                  return (
                    <tr key={ad.id}>
                      <td className="font-mono text-sm">{ad.username}</td>
                      <td className="font-semibold">{ad.nama}</td>
                      <td>{ad.peran === 'UTAMA' ? 'Admin Utama' : 'Admin Grup'}</td>
                      <td className="text-sm">{ad.peran === 'UTAMA' ? 'Semua grup' : ad.grup.map((g) => g.grup.nama).join(', ')}</td>
                      <td>
                        <span className={`lencana ${ad.aktif ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>{ad.aktif ? 'Aktif' : 'Nonaktif'}</span>
                      </td>
                      <td>{ad.harusGantiPassword ? 'Ya' : 'Tidak'}</td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <TombolFormAdmin
                            admin={{ id: ad.id, username: ad.username, nama: ad.nama, peran: ad.peran, grupIds: ad.grup.map((g) => g.grupId) }}
                            grup={grupPilihan}
                            diriSendiri={diriSendiri}
                          />
                          <AksiAkunAdmin id={ad.id} username={ad.username} nama={ad.nama} aktif={ad.aktif} diriSendiri={diriSendiri} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {daftarAdmin.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center text-slate-500">
                      Belum ada akun admin.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

/** Filter dari URL (form GET tanpa JavaScript). Kelas di luar cakupan admin diabaikan. */
function filterSiswaDari(sp: ParamData, kelasIds: number[]): FilterSiswa {
  const kelas = Number(sp.kelas);
  return {
    q: (sp.q ?? '').trim().slice(0, 100),
    kelas: kelasIds.includes(kelas) ? kelas : null,
    status: sp.status && esStatusSiswa(sp.status) ? sp.status : null,
  };
}

async function ambilSiswa(f: FilterSiswa, kelasIds: number[], halDiminta: number) {
  const where: Prisma.SiswaWhereInput = {
    kelasId: { in: f.kelas !== null ? [f.kelas] : kelasIds },
    status: f.status ?? undefined,
    OR: f.q
      ? [
          { nama: { contains: f.q, mode: 'insensitive' } },
          { nis: { contains: f.q, mode: 'insensitive' } },
          { nisn: { contains: f.q, mode: 'insensitive' } },
        ]
      : undefined,
  };
  const total = await prisma.siswa.count({ where });
  const halamanAkhir = Math.max(1, Math.ceil(total / UKURAN_HALAMAN));
  const hal = Math.min(Math.max(1, halDiminta), halamanAkhir);
  const rows = await prisma.siswa.findMany({
    where,
    include: { kelas: true, _count: { select: { peserta: true } } },
    orderBy: [{ kelasId: 'asc' }, { noUrut: 'asc' }],
    skip: (hal - 1) * UKURAN_HALAMAN,
    take: UKURAN_HALAMAN,
  });
  return { rows, total, hal, halamanAkhir };
}

/** Tautan halaman siswa dengan filter yang sama, untuk paginasi. */
function urlSiswa(f: FilterSiswa, hal: number) {
  const p = new URLSearchParams({ tab: 'siswa', hal: String(hal) });
  if (f.q) p.set('q', f.q);
  if (f.kelas !== null) p.set('kelas', String(f.kelas));
  if (f.status) p.set('status', f.status);
  return `?${p.toString()}`;
}
