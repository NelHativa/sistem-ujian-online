import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { KoreksiPerNomor } from '@/components/guru/KoreksiPerNomor';
import { JudulHalaman } from '@/components/StafShell';
import { nomorLayarSiswa } from '@/lib/acak';
import { wajibGuru } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { daftarTeks, poinEsaiDariJson } from '@/lib/kolomJson';
import { kunciNilaiKelas } from '@/lib/kunciNilai';
import { lampiranPeserta, type LampiranTampil } from '@/lib/lampiranHitungan';
import { parseIsi } from '@/lib/penilaian';
import { rekapKelas } from '@/lib/rekap';

export const dynamic = 'force-dynamic';

/** Koreksi esai per nomor soal: satu soal esai, jawaban semua siswa sekelas (reguler + susulan) dalam satu tampilan. */
export default async function KoreksiNomor({
  params,
  searchParams,
}: {
  params: Promise<{ sesiId: string; soalId: string }>;
  searchParams: Promise<{ kelas?: string }>;
}) {
  const { guru } = await wajibGuru();
  const { sesiId: idSesi, soalId: idSoal } = await params;
  const sesiId = Number(idSesi);
  const kelasId = Number((await searchParams).kelas);
  const sesi = await prisma.sesiUjian.findUnique({
    where: { id: sesiId },
    include: { paket: { include: { soal: { where: { tipe: 'ESAI' }, orderBy: { nomor: 'asc' } } } } },
  });
  // Akses sama dengan daftar koreksi kelas: sesi sudah ditutup dan guru mengajar mapel ini di kelas tersebut.
  if (!sesi || !sesi.ditutupAt || !guru.penugasan.some((t) => t.kelasId === kelasId && t.mapelId === sesi.paket.mapelId)) notFound();
  const esai = sesi.paket.soal;
  const soal = esai.find((s) => s.id === Number(idSoal));
  if (!soal) notFound();

  const r = await rekapKelas(sesiId, kelasId);
  const kunci = await kunciNilaiKelas(sesi, kelasId);
  const ikut = r.baris.filter((b) => b.jamMasuk);
  const ids = ikut.map((b) => b.pesertaId);
  const [jawaban, nilai] = await Promise.all([
    prisma.jawaban.findMany({ where: { soalId: soal.id, pesertaId: { in: ids } }, select: { pesertaId: true, isi: true } }),
    prisma.nilai.findMany({ where: { pesertaId: { in: ids } }, select: { pesertaId: true, poinEsai: true } }),
  ]);
  // Soal hitungan: foto lembar hitungan tiap siswa, dan nomor soal ini di layar/kertas masing-masing bila urutan diacak.
  const lampiran = soal.hitungan ? await lampiranPeserta(ids) : new Map<number, LampiranTampil[]>();
  const nomorLayar = new Map<number, number>();
  if (soal.hitungan && sesi.paket.acakSoal) {
    const [semuaSoal, seed] = await Promise.all([
      prisma.soal.findMany({ where: { paketId: sesi.paketId }, orderBy: { nomor: 'asc' }, select: { id: true, tipe: true } }),
      prisma.pesertaSesi.findMany({ where: { id: { in: ids } }, select: { id: true, seed: true } }),
    ]);
    for (const ps of seed) nomorLayar.set(ps.id, nomorLayarSiswa(semuaSoal, ps.seed, true).get(soal.id) ?? soal.nomor);
  }
  const teks = new Map(jawaban.map((j) => [j.pesertaId, parseIsi(j.isi)]));
  const poin = new Map(nilai.map((n) => [n.pesertaId, poinEsaiDariJson(n.poinEsai)[String(soal.id)]]));
  const href = (soalId: number) => `/guru/koreksi/${sesiId}/nomor/${soalId}?kelas=${kelasId}`;

  return (
    <>
      <Link href={`/guru/koreksi/${sesiId}?kelas=${kelasId}`} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Daftar peserta {r.kelas.nama}
      </Link>
      <JudulHalaman judul={`Koreksi per nomor · Esai nomor ${soal.nomor}`} sub={`${r.sesi.paket.mapel.nama} · ${r.kelas.nama} · ${ikut.length} siswa mengikuti ujian`} />
      <nav className="mb-4 flex flex-wrap items-center gap-2" aria-label="Pilih soal esai">
        <span className="text-sm text-slate-600">Soal esai:</span>
        {esai.map((s) => (
          <Link
            key={s.id}
            href={href(s.id)}
            aria-current={s.id === soal.id ? 'page' : undefined}
            className={`angka flex h-9 min-w-[36px] items-center justify-center rounded-lg border-2 px-2 font-heading text-sm font-bold ${
              s.id === soal.id ? 'border-navy bg-navy text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-navy'
            }`}
          >
            {s.nomor}
          </Link>
        ))}
      </nav>
      <KoreksiPerNomor
        key={soal.id}
        kunci={kunci ? { sejak: kunci.sejak.toISOString(), oleh: kunci.oleh } : null}
        soal={{ id: soal.id, nomor: soal.nomor, teks: soal.teks, gambar: daftarTeks(soal.gambar), bobot: soal.bobot, hitungan: soal.hitungan, pedoman: soal.pedoman }}
        baris={ikut.map((b) => {
          const isi = teks.get(b.pesertaId);
          const p = poin.get(b.pesertaId);
          const ditutup = r.semuaSesi.find((s) => s.id === b.sesiId)?.ditutupAt;
          return {
            pesertaId: b.pesertaId,
            nama: b.siswa.nama,
            noUrut: b.siswa.noUrut,
            susulan: b.tipeSesi === 'SUSULAN',
            jawaban: typeof isi === 'string' ? isi : null,
            poin: typeof p === 'number' ? p : null,
            lampiran: lampiran.get(b.pesertaId) ?? [],
            nomorSiswa: nomorLayar.get(b.pesertaId) ?? null,
            terkunci: ditutup ? null : 'Sesi susulan belum ditutup. Koreksi dibuka setelah sesi ditutup.',
            hrefSiswa: `/guru/koreksi/${b.sesiId}/${b.pesertaId}?kelas=${kelasId}&dari=${sesiId}`,
          };
        })}
      />
    </>
  );
}
