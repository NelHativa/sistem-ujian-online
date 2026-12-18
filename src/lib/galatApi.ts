// Galat API bersama untuk route admin dan guru (P3-19). Modul ini tidak mengimpor apa pun dari proyek, jadi aman dipakai di mana saja.
import { NextResponse } from 'next/server';

export class GalatApi extends Error {
  constructor(
    public status: number,
    public pesan: string,
  ) {
    super(pesan);
  }
}

export function jawabGalatApi(e: unknown) {
  if (e instanceof GalatApi) return NextResponse.json({ pesan: e.pesan }, { status: e.status });
  console.error(e);
  return NextResponse.json({ pesan: 'Terjadi kesalahan di server.' }, { status: 500 });
}

/** Membaca body JSON permintaan. Body rusak, kosong, atau bukan objek (termasuk array) menjadi 400, bukan galat 500 (P3-06). */
export async function bacaBodyJson(req: Request): Promise<any> {
  let isi: unknown;
  try {
    isi = await req.json();
  } catch {
    throw new GalatApi(400, 'Isi permintaan tidak valid.');
  }
  if (typeof isi !== 'object' || isi === null || Array.isArray(isi)) throw new GalatApi(400, 'Isi permintaan tidak valid.');
  return isi;
}
