import { JudulHalaman } from '@/components/StafShell';
import { TombolEditGuru, TombolEditSiswa } from '@/components/admin/EditAkun';
import { TombolResetPassword } from '@/components/admin/TombolResetPassword';
import { wajibAdmin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getPengaturan } from '@/lib/settings';

export default async function DataMaster({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { admin, grupIds } = await wajibAdmin();
  const { gantiPasswordAktif } = await getPengaturan();
  const guruUtama = admin.peran === 'UTAMA';
  const resetGuru = gantiPasswordAktif && guruUtama;
  const tab = (await searchParams).tab ?? 'siswa';
  const kelas = await prisma.kelas.findMany({ where: { grupId: { in: grupIds } }, include: { grup: true, _count: { select: { siswa: true } } }, orderBy: { nama: 'asc' } });
  const kelasOpsi = kelas.map((k) => ({ id: k.id, nama: k.nama }));
  const siswa = await prisma.siswa.findMany({ where: { kelasId: { in: kelas.map((k) => k.id) } }, include: { kelas: true }, orderBy: [{ kelasId: 'asc' }, { noUrut: 'asc' }] });
  const guru = await prisma.guru.findMany({ include: { penugasan: { include: { mapel: true, kelas: true } } } });
  const tabs = [
    ['siswa', `Siswa (${siswa.length})`],
    ['guru', `Guru (${guru.length})`],
    ['kelas', `Kelas (${kelas.length})`],
  ];
  return (
    <>
      <JudulHalaman judul="Data master" sub="Username dan password ditampilkan apa adanya, jaga layar ini dari siswa. Ubah data akun lewat tombol Edit." />
      <div className="mb-3 flex gap-1">
        {tabs.map(([k, l]) => (
          <a key={k} href={`?tab=${k}`} className={`btn btn-kecil ${tab === k ? 'bg-navy text-white' : 'border border-slate-300 bg-white text-slate-700'}`}>
            {l}
          </a>
        ))}
      </div>
      <div className="kartu overflow-x-auto">
        {tab === 'siswa' && (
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
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {siswa.map((s) => (
                <tr key={s.id}>
                  <td>{s.kelas.nama}</td>
                  <td className="angka">{s.noUrut}</td>
                  <td className="font-mono text-sm">{s.nis}</td>
                  <td className="font-mono text-sm">{s.nisn ?? <span className="text-slate-400">— (login pakai NIS)</span>}</td>
                  <td className="font-semibold">{s.nama}</td>
                  <td>{s.jk}</td>
                  <td className="font-mono text-sm">{`${s.tglLahir.slice(6)}-${s.tglLahir.slice(4, 6)}-${s.tglLahir.slice(0, 4)}`}</td>
                  <td className="font-mono text-sm">{s.nisn ?? s.nis}</td>
                  <td className="text-sm">
                    <TeksPassword teks={s.passwordTeks} />
                  </td>
                  <td>
                    <div className="flex gap-1">
                      <TombolEditSiswa
                        siswa={{
                          id: s.id,
                          nis: s.nis,
                          nisn: s.nisn,
                          nama: s.nama,
                          tglLahir: s.tglLahir,
                          jk: s.jk,
                          noUrut: s.noUrut,
                          kelasId: s.kelasId,
                          passwordTeks: s.passwordTeks,
                        }}
                        kelas={kelasOpsi}
                      />
                      {gantiPasswordAktif && <TombolResetPassword tipe="SISWA" id={s.id} nama={s.nama} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === 'guru' && (
          <table className="tabel">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Jenis nomor</th>
                <th>Nomor induk (username)</th>
                <th>Penugasan</th>
                {guruUtama && <th>Password</th>}
                {guruUtama && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {guru.map((g) => (
                <tr key={g.id}>
                  <td className="font-semibold">{g.nama}</td>
                  <td>{g.jenisNomor}</td>
                  <td className="font-mono text-sm">{g.nomorInduk}</td>
                  <td className="text-sm">{g.penugasan.map((p) => `${p.mapel.nama} ${p.kelas.nama}`).join(', ')}</td>
                  {guruUtama && (
                    <>
                      <td className="text-sm">
                        <TeksPassword teks={g.passwordTeks} />
                      </td>
                      <td>
                        <div className="flex gap-1">
                          <TombolEditGuru
                            guru={{
                              id: g.id,
                              nomorInduk: g.nomorInduk,
                              jenisNomor: g.jenisNomor,
                              nama: g.nama,
                              tglLahir: g.tglLahir,
                              passwordTeks: g.passwordTeks,
                            }}
                          />
                          {resetGuru && <TombolResetPassword tipe="GURU" id={g.id} nama={g.nama} />}
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === 'kelas' && (
          <table className="tabel">
            <thead>
              <tr>
                <th>Kelas</th>
                <th>Tingkat</th>
                <th>Jurusan</th>
                <th>Grup</th>
                <th>Jumlah siswa</th>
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
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

function TeksPassword({ teks }: { teks: string | null }) {
  return teks ? <span className="font-mono">{teks}</span> : <span className="text-slate-400">belum tercatat</span>;
}
