import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// P3-05: kelas siswa saat ujian disimpan di PesertaSesi.kelasId. Budi ikut ujian di kelas A, nilainya dikunci, lalu ia
// dipindah ke kelas B. Rekap, leger, hak guru pengampu, dan kunci nilai tetap mengikuti kelas A.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

import { DELETE as hapusKelas } from '@/app/api/admin/kelas/[id]/route';
import { POST as buatSesi } from '@/app/api/admin/sesi/route';
import { GET as bukaLampiran } from '@/app/api/lampiran/[id]/route';
import { POST as kunciNilai } from '@/app/api/guru/nilai/kunci/route';
import { PUT as simpanPoinEsai } from '@/app/api/guru/nilai/[pesertaId]/esai/[soalId]/route';
import { PUT as simpanNilai } from '@/app/api/guru/nilai/[pesertaId]/route';
import { GET as ekspoRekap } from '@/app/api/rekap/route';
import HalamanKoreksi from '@/app/guru/(app)/koreksi/[sesiId]/[pesertaId]/page';
import HalamanLog from '@/app/guru/(app)/log/[pesertaId]/page';
import { isoTanggalWIB } from '@/lib/format';
import { legerKelas } from '@/lib/leger';
import { PESAN_NILAI_TERKUNCI } from '@/lib/kunciNilai';
import { dataPantau } from '@/lib/pantau';
import { daftarPeriode, periodeSesi } from '@/lib/periode';
import { pesertaKelas, rekapKelas } from '@/lib/rekap';
import { DataUji, Perangkat, SOAL_CAMPURAN, bacaJson, menitDariSekarang, params, permintaanJson, prisma } from './bantu';

const data = new DataUji('kelasujian');
let kelasA: { id: number; nama: string };
let kelasB: { id: number; nama: string };
let sesiId: number;
let mulaiSesi: Date;
let paketId: number;
let esaiId: number;
let budi: { id: number };
let cici: { id: number };
let pesertaBudi: { id: number };
let hpGuruA: Perangkat;
let hpGuruB: Perangkat;
let hpAdmin: Perangkat;

const nilaiBudi = async (hp: Perangkat, nilaiAkhir: number) =>
  bacaJson(await hp.panggil(() => simpanNilai(permintaanJson(`/api/guru/nilai/${pesertaBudi.id}`, 'PUT', { nilaiAkhir, poinEsai: {} }), params({ pesertaId: String(pesertaBudi.id) }))));
const esaiBudi = async (hp: Perangkat, poin: number) =>
  bacaJson(
    await hp.panggil(() =>
      simpanPoinEsai(
        permintaanJson(`/api/guru/nilai/${pesertaBudi.id}/esai/${esaiId}`, 'PUT', { poin }),
        params({ pesertaId: String(pesertaBudi.id), soalId: String(esaiId) }),
      ),
    ),
  );
const kunci = async (hp: Perangkat, kelasId: number, aksi: 'KUNCI' | 'BUKA') =>
  bacaJson(await hp.panggil(() => kunciNilai(permintaanJson('/api/guru/nilai/kunci', 'POST', { sesiId, kelasId, aksi, alasan: 'koreksi ulang butir tiga' }))));
const namaDi = (r: Awaited<ReturnType<typeof pesertaKelas>>) => r.baris.map((b) => b.siswa.id);

beforeAll(async () => {
  const sekolah = await data.buatSekolah();
  kelasA = sekolah.kelas;
  kelasB = await data.buatKelas(sekolah.grup.id);
  const { paket, soal } = await data.buatPaket(sekolah, SOAL_CAMPURAN);
  paketId = paket.id;
  esaiId = soal.find((s) => s.tipe === 'ESAI')!.id;
  const sesi = await data.buatSesi(kelasA.id, { paketId, mulai: menitDariSekarang(-120), selesai: menitDariSekarang(-60), ditutupAt: menitDariSekarang(-50) });
  sesiId = sesi.id;
  mulaiSesi = sesi.mulai;
  const guruA = await data.buatGuru([{ mapelId: sekolah.mapel.id, kelasId: kelasA.id }]);
  const guruB = await data.buatGuru([{ mapelId: sekolah.mapel.id, kelasId: kelasB.id }]);
  const admin = await data.buatAdmin({ peran: 'GRUP', grupIds: [sekolah.grup.id] });
  [hpGuruA, hpGuruB, hpAdmin] = [await data.perangkatGuru(guruA.id), await data.perangkatGuru(guruB.id), await data.perangkatAdmin(admin.id)];
  budi = await data.buatSiswa(kelasA.id);
  cici = await data.buatSiswa(kelasA.id);
  pesertaBudi = await data.buatPeserta(sesiId, budi.id, { kehadiran: 'HADIR', jamMasuk: menitDariSekarang(-119), jamKumpul: menitDariSekarang(-70), caraKumpul: 'MANUAL' });
  await data.buatPeserta(sesiId, cici.id, { kehadiran: 'TIDAK_HADIR' });
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('siswa pindah kelas setelah ujian (P3-05)', () => {
  it('sebelum pindah: guru A menilai lalu mengunci, guru B ditolak', async () => {
    expect((await nilaiBudi(hpGuruB, 10)).status).toBe(403);
    expect((await nilaiBudi(hpGuruA, 85)).status).toBe(200);
    expect((await kunci(hpGuruA, kelasA.id, 'KUNCI')).status).toBe(200);
    await prisma.siswa.update({ where: { id: budi.id }, data: { kelasId: kelasB.id } });
  });

  it('rekap kelas A tetap memuat Budi beserta nilainya; kelas B tidak', async () => {
    const a = await rekapKelas(sesiId, kelasA.id);
    expect(namaDi(a)).toEqual([budi.id, cici.id]);
    expect(a.baris[0]).toMatchObject({ pesertaId: pesertaBudi.id, nilaiAkhir: 85 });
    expect(namaDi(await pesertaKelas(sesiId, kelasB.id))).toEqual([]);
  });

  it('leger kelas A tetap memuat Budi; kelas B tidak', async () => {
    const periode = periodeSesi({ mulai: mulaiSesi }, await daftarPeriode());
    const a = await legerKelas(kelasA.id, periode, 'PTS');
    expect(a.kolom).toHaveLength(1);
    expect(a.baris.map((b) => [b.siswa.id, b.rataRata])).toEqual([
      [budi.id, 85],
      [cici.id, null],
    ]);
    expect((await legerKelas(kelasB.id, periode, 'PTS')).siswa).toEqual([]);
  });

  it('pantau menampilkan kelas saat ujian', async () => {
    const baris = (await dataPantau(sesiId)).baris;
    expect(baris.map((b) => [b.siswaId, b.kelas])).toEqual([
      [budi.id, kelasA.nama],
      [cici.id, kelasA.nama],
    ]);
  });

  it('kunci nilai kelas A tetap berlaku untuk guru A (409) di kedua jalur simpan', async () => {
    for (const r of [await nilaiBudi(hpGuruA, 90), await esaiBudi(hpGuruA, 1)]) {
      expect(r).toMatchObject({ status: 409, isi: { pesan: PESAN_NILAI_TERKUNCI } });
    }
  });

  it('guru B (mapel sama, kelas baru Budi) ditolak 403 di kedua jalur simpan', async () => {
    expect((await nilaiBudi(hpGuruB, 10)).status).toBe(403);
    expect((await esaiBudi(hpGuruB, 1)).status).toBe(403);
  });

  // Halaman server component dipanggil sebagai fungsi: pemeriksaan hak dan querynya sungguhan, hanya komponen anaknya yang tidak dirender.
  it('halaman koreksi per siswa dan log: guru A boleh membuka, guru B 404', async () => {
    const pesertaId = String(pesertaBudi.id);
    const buka = [
      () => HalamanKoreksi({ params: Promise.resolve({ sesiId: String(sesiId), pesertaId }), searchParams: Promise.resolve({}) }),
      () => HalamanLog({ params: Promise.resolve({ pesertaId }) }),
    ];
    for (const halaman of buka) {
      const tautanKembali = (await hpGuruA.panggil(halaman)).props.children[0].props.href;
      expect(tautanKembali).toBe(`/guru/koreksi/${sesiId}?kelas=${kelasA.id}`);
      await expect(hpGuruB.panggil(halaman)).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' });
    }
  });

  it('lampiran hitungan: guru A lolos pemeriksaan hak (404 karena filenya memang tidak dibuat), guru B 403', async () => {
    const l = await prisma.lampiranHitungan.create({ data: { pesertaId: pesertaBudi.id, namaFile: 'uji-tidak-ada.png', namaAsli: 'uji.png', mime: 'image/png', ukuran: 1 } });
    const buka = async (hp: Perangkat) => (await hp.panggil(() => bukaLampiran(new Request(`http://uji/api/lampiran/${l.id}`), params({ id: String(l.id) })))).status;
    expect([await buka(hpGuruA), await buka(hpGuruB)]).toEqual([404, 403]);
  });

  it('setelah kunci dibuka, guru A masih bisa mengubah nilai Budi dan mengekspor rekap kelas A', async () => {
    expect((await kunci(hpGuruA, kelasA.id, 'BUKA')).status).toBe(200);
    expect((await nilaiBudi(hpGuruA, 90)).status).toBe(200);
    expect((await rekapKelas(sesiId, kelasA.id)).baris[0].nilaiAkhir).toBe(90);
    const r = await hpGuruA.panggil(() => ekspoRekap(new Request(`http://uji/api/rekap?sesiId=${sesiId}&kelasId=${kelasA.id}`)));
    expect(r.status).toBe(200);
    expect(r.headers.get('content-disposition')).toMatch(/^attachment; filename\*=UTF-8''Rekap_PTS_[^/"\s]+\.xlsx$/);
  });

  it('kelas A yang sudah tidak punya siswa tetap tidak bisa dihapus karena punya data ujian', async () => {
    const r = await bacaJson(await hpAdmin.panggil(() => hapusKelas(permintaanJson(`/api/admin/kelas/${kelasA.id}`, 'DELETE'), params({ id: String(kelasA.id) }))));
    expect(r.status).toBe(409);
    expect(r.isi.pesan).toContain('2 peserta ujian');
  });
});

describe('kelasId saat sesi dibuat admin', () => {
  const kirim = async (isi: object) => {
    const besok = menitDariSekarang(24 * 60);
    const r = await bacaJson(
      await hpAdmin.panggil(() => buatSesi(permintaanJson('/api/admin/sesi', 'POST', { tanggal: isoTanggalWIB(besok), jamMulai: '08:00', jamSelesai: '09:00', ...isi }))),
    );
    if (r.isi?.id) data.sesiIds.push(r.isi.id);
    return r;
  };
  const pesertaDan = (id: number) =>
    prisma.sesiUjian.findUniqueOrThrow({ where: { id }, include: { kelas: { select: { kelasId: true } }, peserta: { select: { siswaId: true, kelasId: true }, orderBy: { siswaId: 'asc' } } } });

  it('Reguler memakai kelas siswa sekarang', async () => {
    const r = await kirim({ tipe: 'REGULER', paketId, kelasIds: [kelasB.id] });
    expect(r.status).toBe(200);
    expect((await pesertaDan(r.isi.id)).peserta).toEqual([{ siswaId: budi.id, kelasId: kelasB.id }]);
  });

  it('Susulan memakai kelas di sesi induk walau siswanya sudah pindah, dan masuk rekap kelas itu', async () => {
    await prisma.siswa.update({ where: { id: cici.id }, data: { kelasId: kelasB.id } });
    const r = await kirim({ tipe: 'SUSULAN', sesiIndukId: sesiId, siswaIds: [cici.id] });
    expect(r.status).toBe(200);
    const s = await pesertaDan(r.isi.id);
    expect(s.kelas).toEqual([{ kelasId: kelasA.id }]);
    expect(s.peserta).toEqual([{ siswaId: cici.id, kelasId: kelasA.id }]);
    expect((await pesertaKelas(sesiId, kelasA.id)).baris.find((b) => b.siswa.id === cici.id)?.tipeSesi).toBe('SUSULAN');
  });
});
