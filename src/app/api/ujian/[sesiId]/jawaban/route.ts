import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { GalatApi } from '@/lib/galatApi';
import { sedangTerkunci } from '@/lib/kunciLayar';
import { kunciPeserta, perbaruiSetelahJawab } from '@/lib/ringkasanPantau';
import { MENIT_MS } from '@/lib/satuanWaktu';
import type { IsiJawaban } from '@/lib/tipeUjian';
import { jawabGalat, konteksUjian } from '@/lib/ujianSiswa';
import { bolehUbahJawaban } from '@/lib/waktu';

type Item = { soalId: number; isi: unknown; ragu?: boolean };
type SoalRingkas = { id: number; tipe: string; opsiIds: Set<number> };

const UMUR_CACHE_MS = 5 * MENIT_MS;
const cacheSoal = new Map<number, { dimuat: number; soal: Map<number, SoalRingkas> }>();

/**
 * Daftar soal paket untuk validasi jawaban, disimpan sementara di memori proses (Jo #8).
 * Aman karena siswa hanya bisa menjawab setelah sesi dimulai, dan saat itu paket sudah Final dan terkunci (paketTerkunci()).
 * Dimuat ulang bila kedaluwarsa atau bila ada soalId yang tidak dikenal (mis. setelah data pengembangan di-reset).
 */
async function soalPaket(paketId: number, soalIds: number[]) {
  const ada = cacheSoal.get(paketId);
  if (ada && Date.now() - ada.dimuat < UMUR_CACHE_MS && soalIds.every((id) => ada.soal.has(id))) return ada.soal;
  const daftar = await prisma.soal.findMany({ where: { paketId }, select: { id: true, tipe: true, opsi: { select: { id: true } } } });
  const soal = new Map(daftar.map((s) => [s.id, { id: s.id, tipe: s.tipe, opsiIds: new Set(s.opsi.map((o) => o.id)) }]));
  cacheSoal.set(paketId, { dimuat: Date.now(), soal });
  return soal;
}

function isiValid(tipe: string, isi: unknown, opsiIds: Set<number>): isi is IsiJawaban {
  if (isi === null) return true;
  if (tipe === 'ESAI') return typeof isi === 'string' && isi.length <= 10_000;
  if (tipe === 'PGK') return Array.isArray(isi) && isi.every((v) => typeof v === 'number' && opsiIds.has(v));
  return typeof isi === 'number' && opsiIds.has(isi);
}

/**
 * Simpan jawaban (UJI-09). Menerima satu item atau antrean beberapa item dari mode offline (UJI-10).
 * Log minimal (Jo #5): penyimpanan dan penolakan jawaban tidak lagi dicatat di log aktivitas.
 * Semua item disimpan dalam satu transaksi (Jo #8).
 */
export async function PUT(req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const { sesiId } = await params;
    const k = await konteksUjian(Number(sesiId));
    const body = await req.json().catch(() => null);
    const items: Item[] = Array.isArray(body?.items) ? body.items : body ? [body] : [];

    if (k.langkah !== 'KERJAKAN') {
      throw new GalatApi(409, 'Jawaban tidak dapat diubah lagi.', k.peserta.jamKumpul ? 'SUDAH_KUMPUL' : 'TERKUNCI');
    }
    if (!bolehUbahJawaban(k.fase)) {
      // WAKTU-02: penguncian ditegakkan di server.
      return NextResponse.json(
        { pesan: 'Waktu edit sudah habis. Jawaban terkunci, silakan tekan Kumpulkan.', kode: 'TERKUNCI', serverNow: k.now.toISOString() },
        { status: 409 },
      );
    }

    const terkunciSampai = k.peserta.terkunciSampai;
    if (terkunciSampai && sedangTerkunci(terkunciSampai.getTime(), k.now.getTime())) {
      // Jo #4: layar terkunci karena pelanggaran. Sengaja 423, bukan 409: klien menyimpan antrean dan mengirim ulang
      // setelah kunci berakhir, sedangkan 409 berarti jawaban terkunci permanen dan antrean dibuang.
      return NextResponse.json(
        {
          pesan: 'Layar sedang dikunci karena pelanggaran. Jawaban dikirim setelah kunci berakhir.',
          kode: 'TERKUNCI_PELANGGARAN',
          terkunciSampai: terkunciSampai.toISOString(),
          serverNow: k.now.toISOString(),
        },
        { status: 423 },
      );
    }

    const soalMap = await soalPaket(k.sesi.paketId, items.map((it) => Number(it.soalId)));
    // Bila satu soal dikirim beberapa kali dalam satu antrean, yang terakhir yang dipakai.
    const valid = new Map<number, { isi: IsiJawaban; ragu: boolean }>();
    for (const it of items) {
      const soal = soalMap.get(Number(it.soalId));
      if (!soal || !isiValid(soal.tipe, it.isi, soal.opsiIds)) continue;
      valid.set(soal.id, { isi: it.isi, ragu: !!it.ragu });
    }

    if (!valid.size) {
      await prisma.pesertaSesi.update({ where: { id: k.peserta.id }, data: { lastSeen: k.now } });
      return NextResponse.json({ ok: true, disimpan: [], serverNow: k.now.toISOString() });
    }
    // #17/P3-44: baris peserta dikunci lebih dulu, lalu jumlahDijawab dihitung ulang di pernyataan yang sama dengan lastSeen.
    await prisma.$transaction([
      kunciPeserta(prisma, k.peserta.id),
      ...[...valid].map(([soalId, { isi, ragu }]) => {
        // Isi kosong disimpan sebagai JSON null, bukan SQL NULL, agar kolom isi selalu terisi.
        const isiDb = isi ?? Prisma.JsonNull;
        return prisma.jawaban.upsert({
          where: { pesertaId_soalId: { pesertaId: k.peserta.id, soalId } },
          create: { pesertaId: k.peserta.id, soalId, isi: isiDb, ragu },
          update: { isi: isiDb, ragu },
        });
      }),
      perbaruiSetelahJawab(prisma, k.peserta.id, k.now),
    ]);
    return NextResponse.json({ ok: true, disimpan: [...valid.keys()], serverNow: k.now.toISOString() });
  } catch (e) {
    return jawabGalat(e);
  }
}
