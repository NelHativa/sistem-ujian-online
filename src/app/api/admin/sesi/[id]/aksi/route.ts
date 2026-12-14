import { NextResponse } from 'next/server';
import { aksesSesiAdmin } from '@/lib/adminApi';
import { prisma } from '@/lib/db';
import { GalatApi, jawabGalatApi } from '@/lib/guruApi';
import { catatLog, konteksDari } from '@/lib/log';
import { validasiPengawas } from '@/lib/pengawas';
import { kumpulkanPeserta } from '@/lib/penutupan';
import { getPengaturan } from '@/lib/settings';
import { tokenDipakaiSesiLain, tokenUnik } from '@/lib/token';
import { bacaDurasiUnggah, durasiUnggahEfektif } from '@/lib/unggahFoto';

/** Tindakan admin (PANTAU-04, SESI-04). Setiap tindakan dicatat. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, sesi } = await aksesSesiAdmin(Number((await params).id));
    const ctx = konteksDari(req);
    const b = await req.json();
    const aktor = { aktorTipe: 'ADMIN' as const, aktorId: admin.id, sesiId: sesi.id, ctx };
    const now = new Date();

    const ambilPeserta = async () => {
      const p = await prisma.pesertaSesi.findFirst({ where: { id: Number(b.pesertaId), sesiId: sesi.id }, include: { siswa: true } });
      if (!p) throw new GalatApi(404, 'Peserta tidak ditemukan.');
      return p;
    };

    switch (b.aksi) {
      case 'RESET_LOGIN': {
        const p = await ambilPeserta();
        await prisma.sesiLogin.updateMany({ where: { akunTipe: 'SISWA', akunId: p.siswaId, aktif: true }, data: { aktif: false } });
        await catatLog({ ...aktor, kode: 'RESET_LOGIN', pesertaId: p.id, data: { admin: admin.username, siswa: p.siswa.nama } });
        return NextResponse.json({ ok: true, pesan: `Login ${p.siswa.nama} direset. Siswa dapat login di perangkat lain dan melanjutkan jawabannya.` });
      }
      case 'PAKSA_KUMPUL': {
        const p = await ambilPeserta();
        const dikumpulkan = await prisma.$transaction(
          (tx) => kumpulkanPeserta(tx, { pesertaIds: [p.id], cara: 'PAKSA_ADMIN', now, aktor: { ...aktor, data: { admin: admin.username } } }),
          { timeout: 30_000 },
        );
        if (!dikumpulkan.length) throw new GalatApi(409, 'Siswa ini belum masuk ujian atau sudah mengumpulkan.');
        return NextResponse.json({ ok: true, pesan: `Jawaban ${p.siswa.nama} dikumpulkan paksa.` });
      }
      case 'PAKSA_KUMPUL_SEMUA': {
        const dikumpulkan = await prisma.$transaction(
          async (tx) => {
            const kandidat = await tx.pesertaSesi.findMany({ where: { sesiId: sesi.id, jamMasuk: { not: null }, jamKumpul: null }, select: { id: true } });
            return kumpulkanPeserta(tx, {
              pesertaIds: kandidat.map((k) => k.id),
              cara: 'PAKSA_ADMIN',
              now,
              aktor: { ...aktor, data: { admin: admin.username, seluruhSesi: true } },
            });
          },
          { timeout: 30_000 },
        );
        return NextResponse.json({ ok: true, pesan: `${dikumpulkan.length} siswa dikumpulkan paksa.` });
      }
      case 'TOKEN_BUAT_ULANG':
      case 'TOKEN_EDIT': {
        let token: string;
        if (b.aksi === 'TOKEN_EDIT') {
          token = String(b.token ?? '').trim();
          if (!/^\d{6}$/.test(token)) throw new GalatApi(400, 'Token harus tepat 6 digit angka.');
          if (await tokenDipakaiSesiLain(token, sesi.mulai, sesi.selesai, sesi.id)) throw new GalatApi(409, 'Token sudah dipakai sesi lain yang waktunya bersamaan.');
        } else token = await tokenUnik(sesi.mulai, sesi.selesai, sesi.id);
        await prisma.sesiUjian.update({ where: { id: sesi.id }, data: { token } });
        await catatLog({ ...aktor, kode: 'TOKEN_DIUBAH', data: { admin: admin.username, cara: b.aksi === 'TOKEN_EDIT' ? 'manual' : 'buat ulang', lama: sesi.token, baru: token } });
        return NextResponse.json({ ok: true, token, pesan: `Token diubah menjadi ${token}. Token lama tidak berlaku lagi bagi siswa yang belum masuk.` });
      }
      case 'ATUR_PENGAWAS': {
        // Cetakan berita acara membaca pengawas langsung dari PengawasSesi, jadi setelah Final daftarnya harus terkunci.
        const beritaAcara = await prisma.beritaAcara.findUnique({ where: { sesiId: sesi.id }, select: { status: true } });
        if (beritaAcara?.status === 'FINAL') throw new GalatApi(409, 'Berita acara sesi ini sudah final, jadi pengawas tidak dapat diubah lagi.');
        const ids = await validasiPengawas(b.pengawasIds);
        await prisma.$transaction([
          prisma.pengawasSesi.deleteMany({ where: { sesiId: sesi.id } }),
          prisma.pengawasSesi.createMany({ data: ids.map((guruId) => ({ sesiId: sesi.id, guruId })) }),
        ]);
        const nama = (await prisma.guru.findMany({ where: { id: { in: ids } }, select: { nama: true } })).map((g) => g.nama);
        await catatLog({ ...aktor, kode: 'PENGAWAS_DIATUR', data: { admin: admin.username, pengawas: nama } });
        return NextResponse.json({ ok: true, pesan: ids.length ? `Pengawas diatur: ${nama.join(', ')}.` : 'Semua pengawas dilepas dari sesi ini.' });
      }
      case 'ATUR_DURASI_UNGGAH': {
        // Jo #2: durasi jendela unggah foto hitungan per sesi; null = kembali ke default global.
        const d = bacaDurasiUnggah(b.menit);
        if (!d.valid) throw new GalatApi(400, 'Durasi unggah harus bilangan bulat 1–120 menit.');
        await prisma.sesiUjian.update({ where: { id: sesi.id }, data: { durasiUnggahMenit: d.menit } });
        const efektif = durasiUnggahEfektif(d.menit, (await getPengaturan()).durasiUnggahFotoMenit);
        await catatLog({ ...aktor, kode: 'ATUR_DURASI_UNGGAH', data: { admin: admin.username, lama: sesi.durasiUnggahMenit, baru: d.menit, menitEfektif: efektif.menit } });
        return NextResponse.json({
          ok: true,
          pesan: efektif.bawaan
            ? `Durasi unggah foto hitungan kembali ke default (${efektif.menit} menit setelah jam selesai).`
            : `Durasi unggah foto hitungan diatur ${efektif.menit} menit setelah jam selesai.`,
        });
      }
      case 'ATUR_WAKTU': {
        // WAKTU-05: masuk awal & toleransi kumpul diatur per sesi.
        if (sesi.ditutupAt) throw new GalatApi(409, 'Sesi sudah ditutup.');
        const masukAwal = Number(b.masukAwalMenit);
        const kumpul = Number(b.toleransiKumpulMenit);
        if (!Number.isInteger(masukAwal) || masukAwal < 0 || masukAwal > 60) throw new GalatApi(400, 'Masuk lebih awal harus bilangan bulat 0–60 menit.');
        if (!Number.isInteger(kumpul) || kumpul < 1 || kumpul > 60) throw new GalatApi(400, 'Toleransi kumpul harus bilangan bulat 1–60 menit.');
        await prisma.sesiUjian.update({ where: { id: sesi.id }, data: { masukAwalMenit: masukAwal, toleransiKumpulMenit: kumpul } });
        await catatLog({
          ...aktor,
          kode: 'WAKTU_SESI_DIUBAH',
          data: {
            admin: admin.username,
            lama: { masukAwalMenit: sesi.masukAwalMenit, toleransiKumpulMenit: sesi.toleransiKumpulMenit },
            baru: { masukAwalMenit: masukAwal, toleransiKumpulMenit: kumpul },
          },
        });
        return NextResponse.json({ ok: true, pesan: `Waktu sesi disimpan: masuk ${masukAwal} menit lebih awal, toleransi kumpul ${kumpul} menit.` });
      }
      default:
        throw new GalatApi(400, 'Aksi tidak dikenal.');
    }
  } catch (e) {
    return jawabGalatApi(e);
  }
}
