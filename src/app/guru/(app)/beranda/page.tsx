import { BookOpen, ChevronRight, ClipboardCheck, Copy, FileText } from 'lucide-react';
import Link from 'next/link';
import { JudulHalaman, LencanaStatusPaket } from '@/components/StafShell';
import { BuatPaket } from '@/components/guru/BuatPaket';
import { SalinPaket } from '@/components/guru/SalinPaket';
import { wajibGuru } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { LABEL_JENIS_UJIAN, tanggalJam } from '@/lib/format';

export default async function BerandaGuru() {
  const { guru } = await wajibGuru();
  const paket = await prisma.paketSoal.findMany({
    where: { guruId: guru.id },
    include: { mapel: true, soal: { select: { bobot: true } }, sesi: { select: { mulai: true } } },
    orderBy: { id: 'asc' },
  });
  const tugas = new Map<string, { mapel: string; mapelId: number; kelas: string[]; tingkat: Set<string> }>();
  for (const p of guru.penugasan) {
    const t = tugas.get(p.mapel.nama) ?? { mapel: p.mapel.nama, mapelId: p.mapelId, kelas: [], tingkat: new Set() };
    t.kelas.push(p.kelas.nama);
    t.tingkat.add(p.kelas.tingkat);
    tugas.set(p.mapel.nama, t);
  }
  const opsiBuat = [...tugas.values()].flatMap((t) => [...t.tingkat].map((tk) => ({ mapelId: t.mapelId, mapel: t.mapel, tingkat: tk })));
  const tingkatMapel = (mapelId: number) => opsiBuat.filter((o) => o.mapelId === mapelId).map((o) => o.tingkat);
  // Paket Final guru lain untuk mapel yang juga diajar: boleh disalin sebagai dasar paket sendiri.
  const paketLain = await prisma.paketSoal.findMany({
    where: { guruId: { not: guru.id }, status: 'FINAL', mapelId: { in: [...new Set(guru.penugasan.map((t) => t.mapelId))] } },
    include: { mapel: true, guru: { select: { nama: true } }, _count: { select: { soal: true } } },
    orderBy: { id: 'desc' },
  });

  return (
    <>
      <JudulHalaman judul={`Selamat datang, ${guru.nama.split(',')[0]}`} sub="Susun paket soal, pastikan tampilannya benar, lalu finalkan. Jadwal dan token diurus admin." />
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <section className="kartu p-4">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <BookOpen className="h-4 w-4 text-navy" /> Penugasan mengajar
          </h2>
          <ul className="mt-3 space-y-3">
            {[...tugas.values()].map((t) => (
              <li key={t.mapel} className="rounded-xl bg-slate-50 p-3">
                <div className="font-semibold">{t.mapel}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {t.kelas.map((k) => (
                    <span key={k} className="lencana bg-white text-slate-600 ring-1 ring-slate-200">
                      {k}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <Link href="/guru/koreksi" className="btn-garis mt-4 w-full">
            <ClipboardCheck className="h-4 w-4" /> Koreksi & nilai
          </Link>
        </section>

        <section className="kartu overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <FileText className="h-4 w-4 text-navy" /> Paket soal saya
            </h2>
            <BuatPaket opsi={opsiBuat} />
          </div>
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Paket</th>
                  <th>Jenis</th>
                  <th>Soal</th>
                  <th>Total bobot</th>
                  <th>Status</th>
                  <th>Sesi terjadwal</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {paket.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td>
                      <div className="font-semibold">{p.judul}</div>
                      <div className="text-xs text-slate-500">
                        {p.mapel.nama} · Kelas {p.tingkat}
                      </div>
                    </td>
                    <td>{LABEL_JENIS_UJIAN[p.jenisUjian] ?? p.jenisUjian}</td>
                    <td className="angka">{p.soal.length}</td>
                    <td className="angka">{p.soal.reduce((a, s) => a + s.bobot, 0)}</td>
                    <td>
                      <LencanaStatusPaket status={p.status} />
                    </td>
                    <td className="text-xs text-slate-600">{p.sesi.length ? p.sesi.map((s) => tanggalJam(s.mulai)).join(', ') : '—'}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <SalinPaket
                          sumber={{ id: p.id, judul: p.judul, mapel: p.mapel.nama, tingkat: p.tingkat, jenisUjian: p.jenisUjian, jumlahSoal: p.soal.length, pemilik: null }}
                          opsiTingkat={tingkatMapel(p.mapelId)}
                        />
                        <Link href={`/guru/paket/${p.id}`} className="btn-garis btn-kecil">
                          Buka <ChevronRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
                {!paket.length && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Belum ada paket soal.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      {paketLain.length > 0 && (
        <section className="kartu mt-4 overflow-hidden">
          <div className="border-b border-slate-100 p-4">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Copy className="h-4 w-4 text-navy" /> Paket guru lain yang bisa disalin
            </h2>
            <p className="mt-1 text-sm text-slate-600">Paket berstatus Final dari guru lain untuk mapel yang Anda ajar. Salinannya menjadi Draf milik Anda; paket asal tidak berubah.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Paket</th>
                  <th>Guru</th>
                  <th>Jenis</th>
                  <th>Soal</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {paketLain.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td>
                      <div className="font-semibold">{p.judul}</div>
                      <div className="text-xs text-slate-500">
                        {p.mapel.nama} · Kelas {p.tingkat}
                      </div>
                    </td>
                    <td className="text-sm">{p.guru.nama}</td>
                    <td>{LABEL_JENIS_UJIAN[p.jenisUjian] ?? p.jenisUjian}</td>
                    <td className="angka">{p._count.soal}</td>
                    <td className="text-right">
                      <SalinPaket
                        sumber={{ id: p.id, judul: p.judul, mapel: p.mapel.nama, tingkat: p.tingkat, jenisUjian: p.jenisUjian, jumlahSoal: p._count.soal, pemilik: p.guru.nama }}
                        opsiTingkat={tingkatMapel(p.mapelId)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
