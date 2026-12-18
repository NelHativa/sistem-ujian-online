import { NextResponse } from 'next/server';
import { aksesAdmin } from '@/lib/adminApi';
import { prisma } from '@/lib/db';
import { bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { idSah } from '@/lib/idParam';
import { periksaBentrokJadwal } from '@/lib/peringatanSesi';
import { bilanganUnik, waktuWIB } from '@/lib/validasiSesi';

/**
 * Peringatan bentrok untuk form satu sesi (Raka #11), dengan aturan yang sama dengan jadwal massal. Hanya memberi tahu; tidak menghalangi simpan.
 * `kecualiSesiId`: sesi yang sedang diubah. Isian yang belum lengkap atau belum valid menghasilkan daftar kosong, bukan galat.
 */
export async function POST(req: Request) {
  try {
    const { grupIds } = await aksesAdmin();
    const b = await bacaBodyJson(req);
    const paketId = Number(b.paketId);
    const kelasIds = bilanganUnik(b.kelasIds);
    let mulai: Date;
    let selesai: Date;
    try {
      mulai = waktuWIB(String(b.tanggal), String(b.jamMulai));
      selesai = waktuWIB(String(b.tanggal), String(b.jamSelesai));
    } catch {
      return NextResponse.json({ peringatan: [] });
    }
    if (!idSah(paketId) || !kelasIds.length || selesai <= mulai) return NextResponse.json({ peringatan: [] });
    const kecuali = idSah(Number(b.kecualiSesiId)) ? Number(b.kecualiSesiId) : undefined;
    // Hanya kelas dalam cakupan admin yang diperiksa dan disebut namanya.
    const kelas = await prisma.kelas.findMany({ where: { id: { in: kelasIds }, grupId: { in: [...grupIds] } }, select: { id: true } });
    const [hasil] = await periksaBentrokJadwal(prisma, [{ paketId, mulai, selesai, kelasIds: kelas.map((k) => k.id), pengawasIds: bilanganUnik(b.pengawasIds) }], grupIds, kecuali);
    // Pada satu sesi, "jadwal ganda" cukup menjadi peringatan: aturan penolakannya hanya berlaku untuk simpan massal.
    return NextResponse.json({ peringatan: [...(hasil.galat ? [hasil.galat] : []), ...hasil.peringatan] });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
