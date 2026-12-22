import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FormKoreksi } from '@/components/guru/FormKoreksi';
import { RincianDihapus } from '@/components/guru/RincianDihapus';
import { nomorLayarSiswa } from '@/lib/acak';
import { mengampuKelas } from '@/lib/aturanPenugasan';
import { wajibGuru } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { idSah } from '@/lib/idParam';
import { daftarTeks, poinEsaiDariJson } from '@/lib/kolomJson';
import { kunciNilaiKelas } from '@/lib/kunciNilai';
import { lampiranPeserta } from '@/lib/lampiranHitungan';
import { cekBenar, bacaIsi, skorSoal } from '@/lib/penilaian';
import { pesertaKelas } from '@/lib/rekap';
import { getPengaturan } from '@/lib/settings';
import { sesiFotoDihapus } from '@/lib/tandaPembersihan';
import { batasUnggahFoto, durasiUnggahEfektif } from '@/lib/unggahFoto';

export default async function Koreksi({
  params,
  searchParams,
}: {
  params: Promise<{ sesiId: string; pesertaId: string }>;
  searchParams: Promise<{ kelas?: string; dari?: string }>;
}) {
  const { guru } = await wajibGuru();
  const id = Number((await params).pesertaId);
  if (!idSah(id)) notFound();
  const sp = await searchParams;
  const p = await prisma.pesertaSesi.findUnique({
    where: { id },
    include: {
      siswa: true,
      kelas: true,
      jawaban: true,
      nilai: true,
      sesi: { include: { paket: { include: { mapel: true, soal: { include: { opsi: { orderBy: { urutan: 'asc' } } }, orderBy: { nomor: 'asc' } } } } } },
    },
  });
  if (!p || !p.sesi.ditutupAt || !mengampuKelas(guru.penugasan, p.kelasId, p.sesi.paket.mapelId)) notFound();
  const dari = Number(sp.dari ?? p.sesiId);
  if (!idSah(dari)) notFound(); // P3-15: `dari` dipakai untuk pesertaKelas() ke Prisma
  if (p.sesi.rincianDihapusAt) {
    return <RincianDihapus href={`/guru/koreksi/${dari}?kelas=${p.kelasId}`} kelas={p.kelas.nama} keterangan={`${p.siswa.nama} · Nilai Akhir ${p.nilai?.nilaiAkhir ?? '—'}`} />;
  }
  const rekap = await pesertaKelas(dari, p.kelasId);
  const urut = rekap.baris.filter((b) => b.jamMasuk);
  const i = urut.findIndex((b) => b.pesertaId === p.id);
  const href = (b?: (typeof urut)[number]) => (b ? `/guru/koreksi/${b.sesiId}/${b.pesertaId}?kelas=${p.kelasId}&dari=${dari}` : null);
  const jawab = new Map(p.jawaban.map((j) => [j.soalId, bacaIsi(j.isi)]));
  const kunci = await kunciNilaiKelas(p.sesi, p.kelasId);
  const [lampiran, t, fotoDihapus] = await Promise.all([lampiranPeserta([p.id]), getPengaturan(), sesiFotoDihapus([p.sesiId])]);
  // Jendela unggah foto hitungan mengikuti aturan Jo #2: sampai N menit setelah jam selesai sesi.
  const { menit } = durasiUnggahEfektif(p.sesi.durasiUnggahMenit, t.durasiUnggahFotoMenit);
  const batasFoto = p.jamKumpul ? batasUnggahFoto(p.sesi.selesai, menit) : null;
  // Nomor yang dilihat siswa (dan ditulis di kertas hitungannya) bila urutan soal diacak.
  const nomorLayar = p.sesi.paket.acakSoal ? nomorLayarSiswa(p.sesi.paket.soal, p.seed, true) : null;

  return (
    <>
      <Link href={`/guru/koreksi/${dari}?kelas=${p.kelasId}`} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Daftar peserta {p.kelas.nama}
      </Link>
      <FormKoreksi
        pesertaId={p.id}
        siswa={{ nama: p.siswa.nama, noUrut: p.siswa.noUrut, kelas: p.kelas.nama, nis: p.siswa.nis }}
        mapel={`${p.sesi.paket.mapel.nama} (${p.sesi.paket.jenisUjian}${p.sesi.tipe === 'SUSULAN' ? ', susulan' : ''})`}
        pelanggaran={p.pelanggaran}
        pgkParsial={p.sesi.paket.pgkParsial && p.sesi.paket.soal.some((s) => s.tipe === 'PGK')}
        soal={p.sesi.paket.soal.map((s) => {
          const isi = jawab.get(s.id) ?? null;
          return {
            id: s.id,
            nomor: s.nomor,
            tipe: s.tipe,
            teks: s.teks,
            bobot: s.bobot,
            gambar: daftarTeks(s.gambar),
            hitungan: s.hitungan,
            pedoman: s.pedoman,
            opsi: s.opsi.map((o) => ({ id: o.id, teks: o.teks, benar: o.benar })),
            isi: isi as number | number[] | string | null,
            benar: cekBenar(s, isi),
            skor: skorSoal(s, isi, p.sesi.paket),
            nomorSiswa: nomorLayar?.get(s.id) ?? null,
          };
        })}
        poinEsaiAwal={poinEsaiDariJson(p.nilai?.poinEsai)}
        nilaiAkhirAwal={p.nilai?.nilaiAkhir ?? null}
        catatanAwal={p.nilai?.catatan ?? ''}
        versiNilai={p.nilai?.updatedAt.toISOString() ?? null}
        terkunci={kunci ? { sejak: kunci.sejak.toISOString(), oleh: kunci.oleh } : null}
        lampiran={lampiran.get(p.id) ?? []}
        fotoDihapus={fotoDihapus.has(p.sesiId)}
        unggahSampai={batasFoto && batasFoto > new Date() ? batasFoto.toISOString() : null}
        sebelumnya={href(urut[i - 1])}
        berikutnya={href(urut[i + 1])}
        posisi={`${i + 1} dari ${urut.length}`}
      />
    </>
  );
}
