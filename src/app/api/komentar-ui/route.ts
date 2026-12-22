import { NextResponse } from 'next/server';
import { bacaKomentar, komentarUiAktif, simpanKomentar } from './berkas';

/** Menyimpan komentar UI ke docs/komentar-ui.md. Menjawab 404 bila alatnya tidak aktif, termasuk selalu di produksi. */
export async function POST(req: Request) {
  if (!komentarUiAktif()) return NextResponse.json({ pesan: 'Tidak ditemukan.' }, { status: 404 });
  const komentar = bacaKomentar(await req.json().catch(() => null));
  if (!komentar) return NextResponse.json({ pesan: 'Komentar tidak lengkap.' }, { status: 400 });
  return NextResponse.json({ nomor: await simpanKomentar(komentar) });
}
