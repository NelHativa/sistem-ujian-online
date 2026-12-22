import { NextResponse } from 'next/server';
import { awalanPengunggah } from '@/lib/aksesGambar';
import { jawabGalatApi } from '@/lib/galatApi';
import { aksesGuru } from '@/lib/guruApi';
import { simpanGambarSoal } from '@/lib/penyimpanan';
import { deteksiPngJpeg } from '@/lib/unggahFoto';

const MAKS = 5 * 1024 * 1024;

/** Unggah gambar badan soal (SOAL-03): JPG/PNG, maks. 5 MB. */
export async function POST(req: Request) {
  try {
    const { guru } = await aksesGuru();
    const form = await req.formData();
    const file = form.get('berkas');
    if (!(file instanceof File)) return NextResponse.json({ pesan: 'Berkas tidak ditemukan.' }, { status: 400 });
    if (file.size > MAKS) return NextResponse.json({ pesan: 'Ukuran gambar maksimal 5 MB.' }, { status: 400 });
    const buf = Buffer.from(await file.arrayBuffer());
    // Signature PNG/JPEG dari satu sumber bersama (P3-35), bukan dicek ulang di sini.
    const jenis = deteksiPngJpeg(buf);
    if (!jenis) return NextResponse.json({ pesan: 'Format gambar harus JPG atau PNG.' }, { status: 400 });
    // Awalan id guru: gambar yang belum tersimpan di soal tetap bisa dipratinjau pengunggahnya (lihat aksesGambar.ts).
    const nama = await simpanGambarSoal(awalanPengunggah(guru.id), buf, jenis.ekstensi);
    return NextResponse.json({ nama });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
