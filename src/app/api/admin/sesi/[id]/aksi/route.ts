import { NextResponse } from 'next/server';
import { aksesSesiAdmin } from '@/lib/adminApi';
import { aturDurasiUnggah, resetLoginPeserta, type PelakuSesi } from '@/lib/aksiSesi';
import { prisma } from '@/lib/db';
import { GalatApi, bacaBodyJson, jawabGalatApi } from '@/lib/galatApi';
import { idSah } from '@/lib/idParam';
import { konteksDari } from '@/lib/log';
import { kumpulkanPeserta } from '@/lib/penutupan';
import { aturWaktuSesi, gantiToken, ubahSesi } from '@/lib/ubahSesi';

/** Tindakan admin (PANTAU-04, SESI-04). Setiap tindakan dicatat, dengan nama admin di data log. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, grupIds, sesi } = await aksesSesiAdmin(Number((await params).id));
    const ctx = konteksDari(req);
    const b = await bacaBodyJson(req);
    const aktor = { aktorTipe: 'ADMIN' as const, aktorId: admin.id, sesiId: sesi.id, ctx };
    const pelaku: PelakuSesi = { aktor, nama: { admin: admin.nama } };
    const pelakuAdmin = { admin, grupIds, ctx };
    const now = new Date();

    switch (b.aksi) {
      case 'RESET_LOGIN':
        return NextResponse.json({ ok: true, pesan: await resetLoginPeserta(sesi.id, b.pesertaId, pelaku) });
      case 'PAKSA_KUMPUL': {
        const pesertaId = Number(b.pesertaId);
        const p = idSah(pesertaId) ? await prisma.pesertaSesi.findFirst({ where: { id: pesertaId, sesiId: sesi.id }, include: { siswa: true } }) : null;
        if (!p) throw new GalatApi(404, 'Peserta tidak ditemukan.');
        const dikumpulkan = await prisma.$transaction(
          (tx) => kumpulkanPeserta(tx, { pesertaIds: [p.id], cara: 'PAKSA_ADMIN', now, aktor: { ...aktor, data: { admin: admin.nama } } }),
          { timeout: 30_000 },
        );
        if (!dikumpulkan.length) throw new GalatApi(409, 'Siswa ini belum masuk ujian atau sudah mengumpulkan.');
        return NextResponse.json({ ok: true, pesan: `Jawaban ${p.siswa.nama} dikumpulkan paksa.` });
      }
      case 'PAKSA_KUMPUL_SEMUA': {
        const dikumpulkan = await prisma.$transaction(
          async (tx) => {
            // Kunci baris sesi lebih dulu, sama dengan tutupSesi() dan ubahSesi.ts (SesiUjian → PesertaSesi), supaya update massal peserta
            // tidak saling mengunci dengan penutupan yang berjalan bersamaan.
            await tx.$queryRaw`SELECT id FROM "SesiUjian" WHERE id = ${sesi.id} FOR UPDATE`;
            const kandidat = await tx.pesertaSesi.findMany({
              where: { sesiId: sesi.id, jamMasuk: { not: null }, jamKumpul: null },
              select: { id: true },
              orderBy: { id: 'asc' },
            });
            return kumpulkanPeserta(tx, {
              pesertaIds: kandidat.map((k) => k.id),
              cara: 'PAKSA_ADMIN',
              now,
              aktor: { ...aktor, data: { admin: admin.nama, seluruhSesi: true } },
            });
          },
          { timeout: 30_000 },
        );
        return NextResponse.json({ ok: true, pesan: `${dikumpulkan.length} siswa dikumpulkan paksa.` });
      }
      case 'TOKEN_BUAT_ULANG':
      case 'TOKEN_EDIT': {
        const token = await gantiToken(sesi.id, b.aksi === 'TOKEN_EDIT' ? String(b.token ?? '').trim() : null, pelakuAdmin);
        return NextResponse.json({ ok: true, token, pesan: `Token diubah menjadi ${token}. Token lama tidak berlaku lagi bagi siswa yang belum masuk.` });
      }
      case 'ATUR_PENGAWAS': {
        // Implementasinya sama dengan isian pengawas di form edit sesi (409 setelah berita acara final).
        const { pesan } = await ubahSesi(sesi.id, { pengawasIds: b.pengawasIds ?? [] }, pelakuAdmin);
        return NextResponse.json({ ok: true, pesan });
      }
      case 'ATUR_DURASI_UNGGAH':
        return NextResponse.json({ ok: true, pesan: await aturDurasiUnggah(sesi, b.menit, pelaku) });
      case 'ATUR_WAKTU':
        // WAKTU-05: masuk awal & toleransi kumpul diatur per sesi.
        return NextResponse.json({ ok: true, pesan: await aturWaktuSesi(sesi.id, b as { masukAwalMenit: unknown; toleransiKumpulMenit: unknown }, pelakuAdmin) });
      default:
        throw new GalatApi(400, 'Aksi tidak dikenal.');
    }
  } catch (e) {
    return jawabGalatApi(e);
  }
}
