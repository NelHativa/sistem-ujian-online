import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { jawabanPeserta, jawabGalat, konteksUjian, ringkasanSoal, soalUntukSiswa, waktuSesi } from '@/lib/ujianSiswa';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ sesiId: string }> }) {
  try {
    const { sesiId } = await params;
    const k = await konteksUjian(Number(sesiId));
    const { siswa } = k.login;
    // ABS-01: cap ruang tunggu dihapus bila admin mengubah jam mulai (ubahSesi.ts). Siswa yang masih menunggu, dengan token yang tetap berlaku, diberi cap
    // lagi begitu ruang tunggu jadwal baru terbuka; ruang tunggu menyinkron halaman ini berkala. Hanya pengisian pertama yang dipakai.
    if (k.langkah === 'MENUNGGU' && !k.peserta.masukRuangTungguAt) {
      await prisma.pesertaSesi.updateMany({ where: { id: k.peserta.id, jamMasuk: null, masukRuangTungguAt: null }, data: { masukRuangTungguAt: k.now } });
    } else if (k.langkah === 'KERJAKAN') {
      // #17: setelah reload, detak pertama baru dikirim 0–10 detik kemudian; tanpa ini siswa sempat tampil offline di Pantau.
      // Kedua cabang tidak pernah berjalan bersamaan, jadi GET tetap paling banyak satu update; ruang tunggu tidak ikut ditulis.
      await prisma.pesertaSesi.update({ where: { id: k.peserta.id }, data: { lastSeen: k.now } });
    }
    const base = {
      serverNow: k.now.toISOString(),
      fase: k.fase,
      langkah: k.langkah,
      waktu: waktuSesi(k.sesi, k.t),
      identitas: {
        nama: siswa.nama,
        nis: siswa.nis,
        nisn: siswa.nisn,
        noUrut: siswa.noUrut,
        kelas: siswa.kelas.nama,
        mapel: k.sesi.paket.mapel.nama,
        jenisUjian: k.sesi.paket.jenisUjian,
        tipeSesi: k.sesi.tipe,
      },
      pesertaId: k.peserta.id,
      jamKumpul: k.peserta.jamKumpul?.toISOString() ?? null,
      pelanggaran: k.peserta.pelanggaran,
      // Kunci layar pelanggaran disimpan di server agar tetap tampil setelah reload (Jo #4).
      terkunciSampai: k.peserta.terkunciSampai?.toISOString() ?? null,
      suaraSirine: k.t.suaraSirine,
      // Batas percobaan token (Jo #6): agar hitung mundur tetap tampil setelah reload di langkah token.
      tokenTerkunciSampai: k.peserta.tokenTerkunciSampai?.toISOString() ?? null,
      adaHitungan: false,
      toleransi: { edit: k.t.toleransiEditMenit, kumpul: k.t.toleransiKumpulMenit, masukAwal: k.sesi.masukAwalMenit },
    };
    // P3-45: halaman konfirmasi hanya butuh jumlah soal dan penanda soal hitungan, bukan isi soal.
    // Ruang tunggu (MENUNGGU) juga hanya menerima ringkasan soal, tanpa isi soal (WAKTU-05).
    if (k.langkah === 'KONFIRMASI' || k.langkah === 'MENUNGGU') {
      return NextResponse.json({ ...base, ...(await ringkasanSoal(k.sesi.paketId)) });
    }
    if (k.langkah !== 'KERJAKAN') return NextResponse.json(base);
    // Isi soal hanya dikirim saat sesi berlangsung dan token benar.
    // Isi soal dari cache per paket; sakelar acak diambil dari paket yang sudah dimuat konteksUjian().
    const soal = await soalUntukSiswa(k.sesi.paketId, k.peserta.seed, k.sesi.paket);
    const jawaban = await jawabanPeserta(k.peserta.id);
    // Saran #3: penanda foto mengikuti sakelar paket yang sudah dimuat konteksUjian(), bukan ada-tidaknya soal hitungan.
    return NextResponse.json({ ...base, soal, jawaban, jumlahSoal: soal.length, adaHitungan: k.sesi.paket.fotoHitungan });
  } catch (e) {
    return jawabGalat(e);
  }
}
