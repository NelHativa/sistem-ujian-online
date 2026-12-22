import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { KoreksiPerNomor } from '@/components/guru/KoreksiPerNomor';
import { RincianDihapus } from '@/components/guru/RincianDihapus';
import { JudulHalaman } from '@/components/StafShell';
import { nomorLayarSiswa } from '@/lib/acak';
import { mengampuKelas } from '@/lib/aturanPenugasan';
import { wajibGuru } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { idSah } from '@/lib/idParam';
import { daftarTeks } from '@/lib/kolomJson';
import { kunciNilaiKelas } from '@/lib/kunciNilai';
import { lampiranPeserta, type LampiranTampil } from '@/lib/lampiranHitungan';
import { bacaIsi } from '@/lib/penilaian';
import { pesertaKelas } from '@/lib/rekap';
import { sesiFotoDihapus } from '@/lib/tandaPembersihan';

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
  if (!idSah(sesiId)) notFound();
  const sesi = await prisma.sesiUjian.findUnique({
    where: { id: sesiId },
    include: { paket: { include: { soal: { where: { tipe: 'ESAI' }, orderBy: { nomor: 'asc' } } } } },
  });
  // Akses sama dengan daftar koreksi kelas: sesi sudah ditutup dan guru mengajar mapel ini di kelas tersebut.
  if (!sesi || !sesi.ditutupAt || !mengampuKelas(guru.penugasan, kelasId, sesi.paket.mapelId)) notFound();
  const esai = sesi.paket.soal;
  const soal = esai.find((s) => s.id === Number(idSoal));
  if (!soal) notFound();

  // P3-47: halaman ini hanya butuh daftar peserta dan poin esai, bukan rekap lengkap dengan semua soal dan jawaban.
  const [r, kunci] = await Promise.all([pesertaKelas(sesiId, kelasId), kunciNilaiKelas(sesi, kelasId)]);
  if (sesi.rincianDihapusAt) return <RincianDihapus href={`/guru/koreksi/${sesiId}?kelas=${kelasId}`} kelas={r.kelas.nama} keterangan={`Koreksi per nomor · Esai nomor ${soal.nomor}`} />;
  const ikut = r.baris.filter((b) => b.jamMasuk);
  const ids = ikut.map((b) => b.pesertaId);
  const jawaban = await prisma.jawaban.findMany({ where: { soalId: soal.id, pesertaId: { in: ids } }, select: { pesertaId: true, isi: true } });
  // Soal hitungan: foto lembar hitungan tiap siswa, dan nomor soal ini di layar/kertas masing-masing bila urutan diacak.
  const [lampiran, fotoDihapus] = soal.hitungan
    ? await Promise.all([lampiranPeserta(ids), sesiFotoDihapus([...new Set(ikut.map((b) => b.sesiId))])])
    : [new Map<number, LampiranTampil[]>(), new Set<number>()];
  const nomorLayar = new Map<number, number>();
  if (soal.hitungan && sesi.paket.acakSoal) {
    const [semuaSoal, seed] = await Promise.all([
      prisma.soal.findMany({ where: { paketId: sesi.paketId }, orderBy: { nomor: 'asc' }, select: { id: true, tipe: true } }),
      prisma.pesertaSesi.findMany({ where: { id: { in: ids } }, select: { id: true, seed: true } }),
    ]);
    for (const ps of seed) nomorLayar.set(ps.id, nomorLayarSiswa(semuaSoal, ps.seed, true).get(soal.id) ?? soal.nomor);
  }
  const teks = new Map(jawaban.map((j) => [j.pesertaId, bacaIsi(j.isi)]));
  const poin = new Map(ikut.map((b) => [b.pesertaId, b.poinEsai[String(soal.id)]]));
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
            fotoDihapus: fotoDihapus.has(b.sesiId),
            nomorSiswa: nomorLayar.get(b.pesertaId) ?? null,
            terkunci: ditutup ? null : 'Sesi susulan belum ditutup. Koreksi dibuka setelah sesi ditutup.',
            hrefSiswa: `/guru/koreksi/${b.sesiId}/${b.pesertaId}?kelas=${kelasId}&dari=${sesiId}`,
          };
        })}
      />
    </>
  );
}
