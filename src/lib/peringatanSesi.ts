// Peringatan dan kesalahan bentrok jadwal sesi (Raka #11), dihitung di server dari database. Aturan irisannya di bentrokSesi.ts (murni).
// Dipakai pratinjau dan simpan jadwal massal, serta peringatan di form satu sesi. Tidak dipercaya dari klien: simpan menghitung ulang di dalam transaksi.
import type { Prisma } from '@prisma/client';
import { cariBentrok, type Bentrok, type JadwalSesi, type Pasangan, type SesiAda } from './bentrokSesi';
import type { prisma } from './db';
import { jam, tanggalPendek } from './format';

type Db = Prisma.TransactionClient | typeof prisma;

/** `galat`: jadwal ganda persis (menghalangi simpan). `peringatan`: boleh disimpan setelah admin memeriksa. */
export type HasilBentrok = { galat: string | null; peringatan: string[] };

const rentang = (j: { mulai: Date; selesai: Date }) => `${jam(j.mulai)}–${jam(j.selesai)}`;

/** Sesi yang belum ditutup, waktunya beririsan dengan salah satu jadwal, dan memakai kelas atau pengawas yang sama. `kecualiSesiId`: sesi yang sedang diubah. */
async function muatSesiAda(db: Db, jadwal: readonly JadwalSesi[], grupIds: readonly number[], kecualiSesiId?: number) {
  const kelasIds = [...new Set(jadwal.flatMap((j) => j.kelasIds))];
  const guruIds = [...new Set(jadwal.flatMap((j) => j.pengawasIds))];
  if (!jadwal.length) return { ada: [] as SesiAda[], uraian: new Map<number, string | null>() };
  const sesi = await db.sesiUjian.findMany({
    where: {
      ditutupAt: null,
      mulai: { lt: new Date(Math.max(...jadwal.map((j) => j.selesai.getTime()))) },
      selesai: { gt: new Date(Math.min(...jadwal.map((j) => j.mulai.getTime()))) },
      ...(kecualiSesiId ? { id: { not: kecualiSesiId } } : {}),
      OR: [{ kelas: { some: { kelasId: { in: kelasIds } } } }, ...(guruIds.length ? [{ pengawas: { some: { guruId: { in: guruIds } } } }] : [])],
    },
    select: { id: true, paketId: true, mulai: true, selesai: true, paket: { select: { judul: true } }, kelas: { select: { kelasId: true, kelas: { select: { grupId: true } } } }, pengawas: { select: { guruId: true } } },
  });
  const uraian = new Map<number, string | null>();
  const ada: SesiAda[] = sesi.map((s) => {
    // Sesi di grup yang tidak dicakup admin ini tidak diuraikan sama sekali (null), supaya Admin Grup tidak melihat jadwal grup lain.
    const terlihat = s.kelas.some((k) => grupIds.includes(k.kelas.grupId));
    uraian.set(s.id, terlihat ? `sesi "${s.paket.judul}" (${tanggalPendek(s.mulai)}, ${rentang(s)})` : null);
    return { id: s.id, paketId: s.paketId, mulai: s.mulai, selesai: s.selesai, kelasIds: s.kelas.map((k) => k.kelasId), pengawasIds: s.pengawas.map((p) => p.guruId) };
  });
  return { ada, uraian };
}

/**
 * Bentrok dan peringatan Draf untuk setiap jadwal (sejajar dengan `jadwal`). Hanya kelas dalam cakupan `grupIds` yang disebut namanya.
 * `nomorTabel`: nomor baris (mulai 1) setiap jadwal di tabel asal. Daftar `jadwal` boleh sudah dipadatkan (tanpa baris yang tidak valid), jadi nomor
 * yang disebut di pesan tidak boleh diambil dari indeks daftar ini.
 */
export async function periksaBentrokJadwal(db: Db, jadwal: readonly JadwalSesi[], grupIds: readonly number[], kecualiSesiId?: number, nomorTabel?: readonly number[]): Promise<HasilBentrok[]> {
  if (!jadwal.length) return [];
  const { ada, uraian } = await muatSesiAda(db, jadwal, grupIds, kecualiSesiId);
  const bentrok = cariBentrok(jadwal, ada);
  const kelasIds = [...new Set(jadwal.flatMap((j) => j.kelasIds))];
  const guruIds = [...new Set(jadwal.flatMap((j) => j.pengawasIds))];
  const [kelas, guru, paket] = await Promise.all([
    db.kelas.findMany({ where: { id: { in: kelasIds }, grupId: { in: [...grupIds] } }, select: { id: true, nama: true } }),
    db.guru.findMany({ where: { id: { in: guruIds } }, select: { id: true, nama: true } }),
    db.paketSoal.findMany({ where: { id: { in: [...new Set(jadwal.map((j) => j.paketId))] } }, select: { id: true, status: true } }),
  ]);
  const namaKelas = new Map(kelas.map((k) => [k.id, k.nama]));
  const namaGuru = new Map(guru.map((g) => [g.id, g.nama]));
  const draf = new Set(paket.filter((p) => p.status !== 'FINAL').map((p) => p.id));

  const sebut = (p: Pasangan) => ('baris' in p ? `baris ${nomorTabel?.[p.baris] ?? p.baris + 1} (${rentang(jadwal[p.baris])})` : (uraian.get(p.sesiId) ?? `sesi #${p.sesiId}`));
  const grupLain = (p: Pasangan) => 'sesiId' in p && uraian.get(p.sesiId) === null;
  const kunci = (p: Pasangan) => ('baris' in p ? `b${p.baris}` : `s${p.sesiId}`);

  return jadwal.map((j, i) => {
    const daftar = bentrok[i];
    const galat = daftar.find((b): b is Extract<Bentrok, { jenis: 'DUPLIKAT' }> => b.jenis === 'DUPLIKAT');
    const peringatan: string[] = [];
    if (draf.has(j.paketId)) peringatan.push('Paket masih Draf. Sesi tetap dapat dibuat, tetapi tidak dapat dimulai sampai guru memfinalkan paketnya.');
    // Satu peringatan per pasangan (baris atau sesi lain), dengan semua kelas atau pengawas yang bentrok di dalamnya.
    const pasangan = new Map<string, { dengan: Pasangan; kelas: string[]; pengawas: string[] }>();
    for (const b of daftar) {
      if (b.jenis === 'DUPLIKAT') continue;
      const p = pasangan.get(kunci(b.dengan)) ?? { dengan: b.dengan, kelas: [], pengawas: [] };
      if (b.jenis === 'KELAS') p.kelas.push(namaKelas.get(b.id) ?? `#${b.id}`);
      else p.pengawas.push(namaGuru.get(b.id) ?? `#${b.id}`);
      pasangan.set(kunci(b.dengan), p);
    }
    for (const p of pasangan.values()) {
      if (grupLain(p.dengan)) {
        if (p.kelas.length) peringatan.push(`Kelas ${p.kelas.join(', ')} sudah punya sesi di grup lain pada jam yang beririsan.`);
        if (p.pengawas.length) peringatan.push(`Pengawas ${p.pengawas.join(', ')} sudah bertugas di sesi grup lain pada jam yang beririsan.`);
        continue;
      }
      if (p.kelas.length) peringatan.push(`Kelas ${p.kelas.join(', ')} juga punya jadwal yang waktunya beririsan: ${sebut(p.dengan)}.`);
      if (p.pengawas.length) peringatan.push(`Pengawas ${p.pengawas.join(', ')} juga bertugas pada jadwal yang waktunya beririsan: ${sebut(p.dengan)}.`);
    }
    return { galat: galat ? `Sama persis (paket, kelas, dan jam) dengan ${sebut(galat.dengan)}. Hapus salah satunya.` : null, peringatan };
  });
}
