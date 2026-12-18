import { NextResponse } from 'next/server';
import { aksesAdminUtama } from '@/lib/adminApi';
import { bacaBerkasForm, bacaForm } from '@/lib/excelImpor';
import { GalatApi, jawabGalatApi } from '@/lib/galatApi';
import { BATAS_BARIS_KENAIKAN, barisTerisiKenaikan, headerKenaikanCocok, KOLOM_KENAIKAN, PESAN_BUKAN_UTAMA_KENAIKAN } from '@/lib/kenaikanKelas';
import { konteksDari } from '@/lib/log';
import { pratinjauKenaikan, terapkanKenaikan } from '@/lib/terapkanKenaikan';

/** Unggah templat kenaikan kelas (multipart: berkas, simpan). Tanpa `simpan=1` hanya pratinjau. Simpan memeriksa ulang semuanya dan semua-atau-tidak. */
export async function POST(req: Request) {
  try {
    const a = await aksesAdminUtama(PESAN_BUKAN_UTAMA_KENAIKAN);
    const form = await bacaForm(req);
    const [header = [], ...baris] = await bacaBerkasForm(form, KOLOM_KENAIKAN.length);
    if (!headerKenaikanCocok(header)) throw new GalatApi(400, 'Header kolom tidak sesuai templat. Unduh templat kenaikan kelas terbaru, lalu isi ulang.');
    const jumlahBaris = barisTerisiKenaikan(baris).length;
    if (jumlahBaris === 0) throw new GalatApi(400, 'Berkas tidak berisi baris siswa.');
    if (jumlahBaris > BATAS_BARIS_KENAIKAN) throw new GalatApi(400, `Maksimal ${BATAS_BARIS_KENAIKAN} baris siswa per berkas.`);

    if (form.get('simpan') !== '1') return NextResponse.json(await pratinjauKenaikan(baris));
    const hasil = await terapkanKenaikan(baris, { adminId: a.admin.id, ctx: konteksDari(req) });
    if (hasil.galat) {
      return NextResponse.json({ galat: hasil.galat, pesan: `Tidak ada data yang diubah, karena ${hasil.galat.length} baris bergalat. Data siswa mungkin sudah berubah sejak pratinjau.` }, { status: 409 });
    }
    return NextResponse.json({ ok: true, jumlah: hasil.jumlah, perStatus: hasil.perStatus });
  } catch (e) {
    return jawabGalatApi(e);
  }
}
