import { AlertTriangle, CalendarClock, Camera, CheckCircle2, ChevronRight, Clock, Lock } from 'lucide-react';
import Link from 'next/link';
import { TombolGantiPassword } from '@/components/GantiPassword';
import { HitungMundur } from '@/components/HitungMundur';
import { Lambang } from '@/components/Logo';
import { SegarkanBerkala } from '@/components/SegarkanBerkala';
import { TombolKeluar } from '@/components/TombolKeluar';
import { LABEL_SEMESTER } from '@/lib/aturanPeriode';
import { wajibSiswa } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isoTanggalWIB, jam, tanggal } from '@/lib/format';
import { periodeSekarang } from '@/lib/periode';
import { getPengaturan } from '@/lib/settings';
import { PESAN_WAJIB_UNGGAH, batasUnggahFoto, durasiUnggahEfektif, statusUnggah } from '@/lib/unggahFoto';
import { bukaMasuk, faseSesi, toleransiSesi } from '@/lib/waktu';

export const dynamic = 'force-dynamic';

export default async function BerandaSiswa() {
  const { siswa } = await wajibSiswa();
  const now = new Date();
  const [t, periode] = await Promise.all([getPengaturan(), periodeSekarang(now)]);
  const hariIni = isoTanggalWIB(now);
  const semua = await prisma.pesertaSesi.findMany({
    where: { siswaId: siswa.id },
    include: { sesi: { include: { paket: { include: { mapel: true } } } } },
    orderBy: { sesi: { mulai: 'asc' } },
  });
  const ujian = semua.filter((p) => isoTanggalWIB(p.sesi.mulai) === hariIni);
  // Paket yang meminta foto lembar hitungan (sakelar paket, Saran #3): siswa yang sudah kumpul bisa kembali ke panel unggah selama jendelanya terbuka.
  const paketHitungan = new Set(ujian.filter((p) => p.sesi.paket.fotoHitungan).map((p) => p.sesi.paketId));
  // Saran #5: peserta yang sudah punya minimal satu foto (tidak dihitung jumlahnya, Saran #6).
  const sudahFoto = new Set(
    (await prisma.lampiranHitungan.groupBy({ by: ['pesertaId'], where: { pesertaId: { in: ujian.map((p) => p.id) } }, _count: { _all: true } })).map(
      (l) => l.pesertaId,
    ),
  );

  return (
    <div className="min-h-dvh">
      <header className="corak-kawung text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <Lambang className="h-9 w-9" />
            <div className="leading-tight">
              <div className="font-heading text-sm font-bold">Ujian Online Siswa</div>
              <div className="text-xs text-emas">
                {periode.tahunAjaran} · Semester {LABEL_SEMESTER[periode.semester]}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {t.gantiPasswordAktif && <TombolGantiPassword peran="SISWA" terang />}
            <TombolKeluar peran="SISWA" terang />
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-6 pt-2 lg:flex lg:items-end lg:justify-between lg:gap-6">
          <div>
            <p className="text-sm text-blue-200">Selamat datang,</p>
            <h1 className="text-2xl font-bold">{siswa.nama}</h1>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs lg:mt-0">
            <span className="lencana bg-white/10 text-white">Kelas {siswa.kelas.nama}</span>
            <span className="lencana bg-white/10 text-white">No. Urut {siswa.noUrut}</span>
            <span className="lencana bg-white/10 font-mono text-white">{siswa.nisn ? `NISN ${siswa.nisn}` : `NIS ${siswa.nis}`}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6" data-masuk>
        <div className="mb-4 flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold">Ujian hari ini</h2>
          <span className="text-sm text-slate-500">{tanggal(now)}</span>
        </div>
        {ujian.length === 0 && (
          <div className="kartu p-8 text-center text-slate-500">
            <CalendarClock className="mx-auto mb-2 h-8 w-8 text-slate-400" />
            Tidak ada ujian yang dijadwalkan untuk Anda hari ini.
          </div>
        )}
        {/* Satu ujian memenuhi baris; dua ujian berdampingan di laptop; sisa ganjil kembali memenuhi baris. */}
        <ul className="flex flex-wrap gap-3">
          {ujian.map((p) => {
            const fase = faseSesi(p.sesi, toleransiSesi(p.sesi, t), now);
            const sudah = !!p.jamKumpul;
            const buka = bukaMasuk(p.sesi);
            const ruangTunggu = !sudah && fase === 'BELUM_MULAI' && now >= buka;
            const bisaMasuk = !sudah && (fase === 'BERLANGSUNG' || ruangTunggu || (!!p.jamMasuk && fase !== 'BELUM_MULAI' && fase !== 'DITUTUP'));
            // Aturan jendela sama dengan API lampiran (Jo #2): sudah kumpul, sampai N menit setelah jam selesai sesi.
            const menitFoto = durasiUnggahEfektif(p.sesi.durasiUnggahMenit, t.durasiUnggahFotoMenit).menit;
            const bisaUnggah =
              paketHitungan.has(p.sesi.paketId) && statusUnggah({ jamKumpul: p.jamKumpul, selesai: p.sesi.selesai, menit: menitFoto, now }) === 'TERBUKA';
            const batasFoto = bisaUnggah ? batasUnggahFoto(p.sesi.selesai, menitFoto) : null;
            return (
              <li key={p.id} className="kartu flex grow basis-full flex-col overflow-hidden lg:basis-[calc(50%-6px)]">
                <div className="flex grow flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold">{p.sesi.paket.mapel.nama}</h3>
                      <span className="lencana bg-slate-100 text-slate-600">{p.sesi.paket.jenisUjian}</span>
                      {p.sesi.tipe === 'SUSULAN' && <span className="lencana bg-violet-100 text-violet-700">Susulan</span>}
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                      <Clock className="h-4 w-4" /> {jam(p.sesi.mulai)} – {jam(p.sesi.selesai)} WIB
                    </p>
                  </div>
                  <div className="sm:text-right">
                    {sudah ? (
                      <span className="lencana bg-emerald-100 text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Sudah dikumpulkan {jam(p.jamKumpul)}
                      </span>
                    ) : ruangTunggu ? (
                      <div>
                        <span className="lencana bg-blue-100 text-navy">Ruang tunggu dibuka</span>
                        <div className="mt-1 text-sm text-slate-600">
                          Dimulai dalam{' '}
                          <strong className="text-slate-900">
                            <HitungMundur target={p.sesi.mulai.toISOString()} serverNow={now.toISOString()} />
                          </strong>
                        </div>
                      </div>
                    ) : fase === 'BELUM_MULAI' ? (
                      <div>
                        <span className="lencana bg-amber-100 text-amber-800">Belum dimulai</span>
                        <div className="mt-1 text-sm text-slate-600">
                          {p.sesi.masukAwalMenit > 0 ? 'Ruang ujian dibuka dalam' : 'Dimulai dalam'}{' '}
                          <strong className="text-slate-900">
                            <HitungMundur target={(p.sesi.masukAwalMenit > 0 ? buka : p.sesi.mulai).toISOString()} serverNow={now.toISOString()} />
                          </strong>
                        </div>
                      </div>
                    ) : bisaMasuk ? (
                      <span className="lencana bg-blue-100 text-navy">Berlangsung</span>
                    ) : (
                      <span className="lencana bg-slate-200 text-slate-600">Selesai</span>
                    )}
                  </div>
                </div>
                <div className="border-t border-slate-100 bg-slate-50 px-4 py-3">
                  {bisaMasuk ? (
                    <Link href={`/ujian/${p.sesi.id}`} className="btn-primer w-full sm:w-auto">
                      {p.jamMasuk ? 'Lanjutkan ujian' : ruangTunggu ? 'Masuk ruang tunggu' : 'Masuk ujian'} <ChevronRight className="h-4 w-4" />
                    </Link>
                  ) : bisaUnggah && batasFoto ? (
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Link href={`/ujian/${p.sesi.id}`} className="btn-primer w-full sm:w-auto">
                          <Camera className="h-4 w-4" /> Unggah foto hitungan
                        </Link>
                        <span className="text-sm text-slate-600">
                          Sisa waktu unggah{' '}
                          <strong className="text-slate-900">
                            <HitungMundur target={batasFoto.toISOString()} serverNow={now.toISOString()} />
                          </strong>
                        </span>
                      </div>
                      {!sudahFoto.has(p.id) && (
                        <p className="flex items-start gap-2 text-sm font-medium text-amber-900 dark:text-amber-200" role="alert">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {PESAN_WAJIB_UNGGAH}
                        </p>
                      )}
                    </div>
                  ) : (
                    <button className="btn-primer w-full sm:w-auto" disabled>
                      <Lock className="h-4 w-4" /> {sudah ? 'Jawaban telah terkirim' : fase === 'BELUM_MULAI' ? 'Masuk ujian' : 'Ujian telah ditutup'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {/* Raka #10, #11: selama siswa masih punya sesi yang belum ditutup (hari apa pun, karena jadwalnya bisa dipindah ke hari ini), beranda disegarkan berkala. */}
        {semua.some((p) => !p.sesi.ditutupAt && !p.jamKumpul) && <SegarkanBerkala />}
        <p className="mt-6 text-center text-xs text-slate-500">Waktu mengikuti jam server sekolah, bukan jam di perangkat Anda.</p>
      </main>
    </div>
  );
}
