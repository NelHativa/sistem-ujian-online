import { ChevronRight, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { JudulHalaman } from '@/components/StafShell';
import { wajibGuru } from '@/lib/auth';
import { LABEL_STATUS_BA } from '@/lib/beritaAcara';
import { prisma } from '@/lib/db';
import { LABEL_JENIS_UJIAN, tanggalJam, jam } from '@/lib/format';
import { getPengaturan } from '@/lib/settings';
import { faseSesi, LABEL_FASE, toleransiSesi } from '@/lib/waktu';

export const dynamic = 'force-dynamic';

const WARNA_BA: Record<string, string> = {
  BELUM: 'bg-slate-100 text-slate-600',
  DRAF: 'bg-amber-100 text-amber-800',
  FINAL: 'bg-emerald-100 text-emerald-700',
};

/** Daftar sesi yang ditugaskan admin kepada guru ini sebagai pengawas. */
export default async function DaftarMengawas() {
  const { guru } = await wajibGuru();
  const t = await getPengaturan();
  const tugas = await prisma.pengawasSesi.findMany({
    where: { guruId: guru.id },
    include: { sesi: { include: { paket: { include: { mapel: true } }, kelas: { include: { kelas: true } }, beritaAcara: { select: { status: true } } } } },
    orderBy: { sesi: { mulai: 'desc' } },
  });

  return (
    <>
      <JudulHalaman
        judul="Mengawas"
        sub="Sesi ujian yang ditugaskan admin kepada Anda. Pantau peserta, reset login siswa yang pindah perangkat, dan isi berita acara."
      />
      <section className="kartu overflow-hidden">
        <div className="overflow-x-auto">
          <table className="tabel">
            <thead>
              <tr>
                <th>Mapel</th>
                <th>Kelas</th>
                <th>Jadwal</th>
                <th>Status sesi</th>
                <th>Berita acara</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {tugas.map(({ sesi: s }) => {
                const fase = faseSesi(s, toleransiSesi(s, t));
                const ba = s.beritaAcara?.status ?? 'BELUM';
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td>
                      <div className="font-semibold">{s.paket.mapel.nama}</div>
                      <div className="text-xs text-slate-500">
                        {LABEL_JENIS_UJIAN[s.paket.jenisUjian] ?? s.paket.jenisUjian}
                        {s.tipe === 'SUSULAN' && ' · Susulan'}
                      </div>
                    </td>
                    <td className="text-sm">
                      {s.kelas.map((k) => k.kelas.nama).join(', ')}
                      {s.ruang && <div className="text-xs text-slate-500">Ruang {s.ruang}</div>}
                    </td>
                    <td className="angka whitespace-nowrap text-sm">
                      {tanggalJam(s.mulai)}–{jam(s.selesai)}
                    </td>
                    <td>
                      <span className={`lencana ${fase === 'BERLANGSUNG' ? 'bg-blue-100 text-navy' : fase === 'DITUTUP' ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-800'}`}>
                        {LABEL_FASE[fase]}
                      </span>
                    </td>
                    <td>
                      <span className={`lencana ${WARNA_BA[ba]}`}>{LABEL_STATUS_BA[ba]}</span>
                    </td>
                    <td className="text-right">
                      <Link href={`/guru/mengawas/${s.id}`} className="btn-garis btn-kecil">
                        Buka <ChevronRight className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {!tugas.length && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    <ShieldCheck className="mx-auto mb-1 h-5 w-5" /> Anda belum ditugaskan sebagai pengawas sesi mana pun.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
