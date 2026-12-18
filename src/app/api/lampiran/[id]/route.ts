import { mengampuKelas } from '@/lib/aturanPenugasan';
import { PESAN_GANTI_PASSWORD_API, adminLogin, guruLogin } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { idSah } from '@/lib/idParam';
import { bacaLampiran } from '@/lib/penyimpanan';
import { responsLampiran } from '@/lib/unggahFoto';

export const dynamic = 'force-dynamic';

/**
 * File lembar hitungan siswa untuk staf (Jo #2): admin yang cakupan grupnya meliputi sesi itu,
 * guru pengawas sesi itu, guru pemilik paket sesi itu, atau guru pengampu, yaitu guru yang mengajar mapel paket itu
 * di kelas siswa saat ujian (P3-05, sama dengan hak halaman koreksi dan log, Gusti #6). File tidak pernah disajikan publik.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const id = Number((await params).id);
    // P3-15: id yang tidak sah (NaN, pecahan, nol, negatif, di luar int4) dianggap tidak ditemukan, tidak diteruskan ke Prisma.
    const lampiran = idSah(id)
      ? await prisma.lampiranHitungan.findUnique({
          where: { id },
          include: {
            peserta: {
              select: {
                kelasId: true,
                sesi: {
                  select: {
                    id: true,
                    paket: { select: { guruId: true, mapelId: true } },
                    kelas: { select: { kelas: { select: { grupId: true } } } },
                    pengawas: { select: { guruId: true } },
                  },
                },
              },
            },
          },
        })
      : null;

    const [admin, guru] = await Promise.all([adminLogin(), guruLogin()]);
    if (!admin && !guru) throw new GalatApi(401, 'Harus login sebagai admin atau guru.');
    if (admin?.admin.harusGantiPassword || guru?.guru.harusGantiPassword) throw new GalatApi(403, PESAN_GANTI_PASSWORD_API);
    if (!lampiran) throw new GalatApi(404, 'File tidak ditemukan.');

    const { sesi, kelasId } = lampiran.peserta;
    const bolehAdmin = !!admin && sesi.kelas.some((k) => admin.grupIds.includes(k.kelas.grupId));
    const bolehGuru =
      !!guru &&
      (sesi.paket.guruId === guru.guru.id ||
        sesi.pengawas.some((p) => p.guruId === guru.guru.id) ||
        mengampuKelas(guru.guru.penugasan, kelasId, sesi.paket.mapelId));
    if (!bolehAdmin && !bolehGuru) throw new GalatApi(403, 'Anda tidak berhak melihat file ini.');

    const isi = await bacaLampiran(sesi.id, lampiran.namaFile);
    if (!isi) throw new GalatApi(404, 'File tidak ditemukan di penyimpanan.');
    return responsLampiran(lampiran, isi);
  } catch (e) {
    return jawabGalatApi(e);
  }
}
