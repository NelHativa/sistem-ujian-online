import type { Prisma } from '@prisma/client';
import { prisma } from './db';
import { LABEL_LOG } from './labelAktivitas';
import { ringkasPerangkat } from './perangkat';

export type KonteksReq = { ip: string | null; ua: string | null };

export function konteksDari(req: Request): KonteksReq {
  const h = req.headers;
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip') ?? null;
  return { ip, ua: h.get('user-agent') };
}

export type ArgumenLog = {
  kode: string;
  aktorTipe: 'SISWA' | 'GURU' | 'ADMIN' | 'SISTEM' | 'ANONIM';
  aktorId?: string | number | null;
  pesertaId?: number | null;
  sesiId?: number | null;
  data?: Prisma.InputJsonObject;
  ctx?: KonteksReq;
  waktu?: Date;
};

type BarisLog = Prisma.LogAktivitasCreateManyInput & { waktu: Date };

/**
 * Bentuk baris log, siap untuk `create` atau `createMany`. Jam log diisi di sini (bukan default DB), supaya ringkasan aktivitas
 * di PesertaSesi (#17) memakai jam yang sama persis dengan baris lognya.
 */
export function dataLog(args: ArgumenLog): BarisLog {
  return {
    kode: args.kode,
    aktorTipe: args.aktorTipe,
    aktorId: args.aktorId != null ? String(args.aktorId) : null,
    pesertaId: args.pesertaId ?? null,
    sesiId: args.sesiId ?? null,
    data: args.data ?? {},
    ip: args.ctx?.ip ?? null,
    perangkat: args.ctx?.ua ? ringkasPerangkat(args.ctx.ua) : null,
    waktu: args.waktu ?? new Date(),
  };
}

/**
 * #17/P3-44: aktivitas terakhir peserta untuk Pantau, satu update per kelompok (kode, jam). Bila satu peserta punya beberapa log,
 * yang terakhir di daftar yang dipakai, sama dengan urutan id log.
 */
function perbaruiAktivitas(db: Prisma.TransactionClient | typeof prisma, baris: BarisLog[]) {
  const terakhir = new Map<number, BarisLog>();
  for (const b of baris) if (b.pesertaId != null) terakhir.set(b.pesertaId, b);
  const kelompok = new Map<string, { kode: string; waktu: Date; ids: number[] }>();
  for (const [id, b] of terakhir) {
    const kunci = `${b.kode}|${b.waktu.getTime()}`;
    const k = kelompok.get(kunci) ?? { kode: b.kode, waktu: b.waktu, ids: [] };
    k.ids.push(id);
    kelompok.set(kunci, k);
  }
  return [...kelompok.values()].map((k) =>
    db.pesertaSesi.updateMany({ where: { id: { in: k.ids } }, data: { aktivitasKode: k.kode, aktivitasWaktu: k.waktu } }),
  );
}

/**
 * Menulis log di dalam transaksi pemanggil (mis. bersama perubahan nilai), termasuk ringkasan aktivitas peserta untuk Pantau.
 * Satu-satunya jalur menulis log selain `catatLog()` dan `kumpulkanPeserta()` (yang mengisi aktivitas di update kumpulnya sendiri).
 */
export async function tulisLog(tx: Prisma.TransactionClient, args: ArgumenLog | ArgumenLog[]) {
  const baris = (Array.isArray(args) ? args : [args]).map(dataLog);
  if (!baris.length) return;
  await tx.logAktivitas.createMany({ data: baris });
  for (const update of perbaruiAktivitas(tx, baris)) await update;
}

/** Log di luar transaksi. Log yang punya pesertaId ditulis bersama ringkasan aktivitasnya dalam satu transaksi. */
export async function catatLog(args: ArgumenLog) {
  const baris = dataLog(args);
  if (baris.pesertaId == null) await prisma.logAktivitas.create({ data: baris });
  else await prisma.$transaction([prisma.logAktivitas.create({ data: baris }), ...perbaruiAktivitas(prisma, [baris])]);
}

/** Kode log baru ditambah di KODE_LOG (src/lib/labelAktivitas.ts); LABEL_LOG diekspor ulang dari sana (P3-31). */
export { LABEL_LOG };

/**
 * Hanya pindah tab/aplikasi yang pelanggaran (Jo #4/#5). Sirine dan kunci layar adalah akibat dari KELUAR_TAB yang sama,
 * jadi tidak masuk sini: bila masuk, satu kejadian terhitung dua kali.
 */
export const KODE_PELANGGARAN = new Set(['KELUAR_TAB']);

/** Kode lama dari sebelum versi full. Tetap tampil di lini masa, tetapi bukan pelanggaran. */
export const KODE_CATATAN_LAMA = new Set(['PRINTSCREEN_TERDETEKSI', 'KELUAR_LAYAR_PENUH']);
