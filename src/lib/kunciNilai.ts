// Kunci nilai per kelas pada satu sesi (beserta susulannya), disimpan di SesiKelas milik sesi induk (Reguler).
import { prisma } from './db';
import { objekJson } from './kolomJson';

export type KunciNilai = { sejak: Date; oleh: string };

/** Sesi induk: susulan memakai rekap dan kunci nilai sesi Reguler-nya. */
export const idInduk = (s: { id: number; sesiIndukId: number | null }) => s.sesiIndukId ?? s.id;

export const PESAN_NILAI_TERKUNCI = 'Nilai kelas ini sudah dikunci. Buka kunci (dengan alasan) di daftar koreksi kelas bila perlu mengubahnya.';

export async function kunciNilaiKelas(sesi: { id: number; sesiIndukId: number | null }, kelasId: number): Promise<KunciNilai | null> {
  const sk = await prisma.sesiKelas.findUnique({ where: { sesiId_kelasId: { sesiId: idInduk(sesi), kelasId } } });
  return sk?.nilaiDikunciAt ? { sejak: sk.nilaiDikunciAt, oleh: sk.nilaiDikunciOleh ?? '' } : null;
}

/** Riwayat kunci dan buka kunci satu kelas, terbaru dulu (dari log aktivitas). */
export async function riwayatKunci(sesiIndukId: number, kelasId: number, batas = 10) {
  const log = await prisma.logAktivitas.findMany({
    where: { sesiId: sesiIndukId, kode: { in: ['NILAI_DIKUNCI', 'KUNCI_NILAI_DIBUKA'] } },
    orderBy: { id: 'desc' },
    take: 200,
  });
  return log
    .map((l) => ({ l, d: objekJson(l.data) }))
    .filter(({ d }) => d.kelasId === kelasId)
    .slice(0, batas)
    .map(({ l, d }) => ({
      id: l.id,
      waktu: l.waktu.toISOString(),
      kode: l.kode,
      oleh: typeof d.guru === 'string' ? d.guru : '',
      alasan: typeof d.alasan === 'string' ? d.alasan : null,
    }));
}
