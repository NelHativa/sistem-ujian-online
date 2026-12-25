import { ChevronRight, Lock } from 'lucide-react';
import Link from 'next/link';
import { JudulHalaman } from '@/components/StafShell';
import { wajibGuru } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { jam, tanggal } from '@/lib/format';

/** Jumlah siswa yang sudah dinilai sebagai batang: kuning selama masih ada yang belum, hijau bila semuanya sudah. */
function BatangNilai({ dinilai, total, dikunci }: { dinilai: number; total: number; dikunci: boolean }) {
  const penuh = total > 0 && dinilai === total;
  return (
    <div className="w-36">
      <div className="flex h-5 items-center justify-between">
        <span className="angka text-sm font-semibold">
          {dinilai}/{total}
        </span>
        {dikunci && (
          <span className="lencana bg-slate-800 text-white">
            <Lock className="h-3 w-3" /> Dikunci
          </span>
        )}
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`${dinilai} dari ${total} siswa sudah dinilai`} title={`${dinilai} dari ${total} siswa sudah dinilai`}>
        {dinilai > 0 && <div className={`h-full min-w-2 rounded-full ${penuh ? 'bg-emerald-500' : 'bg-emas'}`} style={{ width: `${(dinilai / total) * 100}%` }} />}
      </div>
    </div>
  );
}

export default async function DaftarKoreksi() {
  const { guru } = await wajibGuru();
  const pasangan = guru.penugasan.map((p) => ({ mapelId: p.mapelId, kelasId: p.kelasId }));
  const sesi = await prisma.sesiUjian.findMany({
    where: { tipe: 'REGULER', paket: { mapelId: { in: pasangan.map((p) => p.mapelId) } } },
    include: { paket: { include: { mapel: true } }, kelas: { include: { kelas: true } } },
    orderBy: { mulai: 'desc' },
  });
  const item = [];
  for (const s of sesi) {
    for (const k of s.kelas) {
      if (!pasangan.some((p) => p.mapelId === s.paket.mapelId && p.kelasId === k.kelasId)) continue;
      const peserta = await prisma.pesertaSesi.findMany({
        where: { kelasId: k.kelasId, sesi: { OR: [{ id: s.id }, { sesiIndukId: s.id }] } },
        include: { nilai: true },
      });
      const unik = new Set(peserta.map((p) => p.siswaId));
      const dinilai = new Set(peserta.filter((p) => p.nilai?.nilaiAkhir != null).map((p) => p.siswaId));
      item.push({ s, kelas: k.kelas, total: unik.size, dinilai: dinilai.size, dikunci: !!k.nilaiDikunciAt });
    }
  }
  return (
    <>
      <JudulHalaman judul="Koreksi & nilai" />
      <div className="kartu overflow-x-auto">
        <table className="tabel">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Mapel</th>
              <th>Kelas</th>
              <th>Status sesi</th>
              <th>Status koreksi</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {item.map(({ s, kelas, total, dinilai, dikunci }) => (
              <tr key={`${s.id}-${kelas.id}`} className="hover:bg-slate-50">
                <td className="whitespace-nowrap text-sm">
                  {tanggal(s.mulai)}
                  <div className="angka text-xs text-slate-500">
                    {jam(s.mulai)}–{jam(s.selesai)}
                  </div>
                </td>
                <td className="font-semibold">
                  {s.paket.mapel.nama} <span className="text-xs font-normal text-slate-500">{s.paket.jenisUjian}</span>
                </td>
                <td>{kelas.nama}</td>
                <td>{s.ditutupAt ? <span className="lencana bg-slate-200 text-slate-700">Ditutup</span> : <span className="lencana bg-blue-100 text-navy">Belum ditutup</span>}</td>
                <td>
                  <BatangNilai dinilai={dinilai} total={total} dikunci={dikunci} />
                </td>
                <td className="text-right">
                  {s.ditutupAt ? (
                    <Link href={`/guru/koreksi/${s.id}?kelas=${kelas.id}`} className="btn-primer btn-kecil">
                      Koreksi <ChevronRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Lock className="h-3.5 w-3.5" /> setelah ditutup
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
