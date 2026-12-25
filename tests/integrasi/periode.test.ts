import { randomInt } from 'crypto';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// P3-04: periode semester diatur Admin Utama. Baris uji memakai tahun ajaran jauh di depan, sehingga periode asli tidak tersentuh.
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

import { DELETE as hapus, PATCH as ubah } from '@/app/api/admin/periode/[id]/route';
import { POST as tambah } from '@/app/api/admin/periode/route';
import { periodeDariTanggal } from '@/lib/aturanPeriode';
import { buatExcelRekap } from '@/lib/excel';
import { LABEL_JENIS_UJIAN } from '@/lib/format';
import { buatExcelLeger, daftarPeriodeKelas, legerKelas } from '@/lib/leger';
import { daftarPeriode, periodeSekarang, sesiDiLuarPeriode } from '@/lib/periode';
import { DataUji, Perangkat, SOAL_CAMPURAN, bacaJson, params, permintaanJson, prisma, tahunDasarUji } from './bantu';

const data = new DataUji('periode');
let sekolah: Awaited<ReturnType<DataUji['buatSekolah']>>;
let utama: Perangkat;
let adminGrup: Perangkat;
let wajibGanti: Perangkat;

/** Tahun dasar acak per run (dipakai sampai T + 7, pita di bantu.ts), supaya sisa run yang terhenti tidak menggagalkan semua run berikutnya. */
const T = tahunDasarUji('periode');
const TA = `${T}/${T + 1}`;
const GANJIL = { tahunAjaran: TA, semester: 'GANJIL', mulai: `${T}-07-10`, selesai: `${T}-12-20` };
const GENAP = { tahunAjaran: TA, semester: 'GENAP', mulai: `${T}-12-21`, selesai: `${T + 1}-06-20` };
const ID_TIDAK_ADA = 2_000_000_000;

async function kirimTambah(hp: Perangkat, isi: object) {
  const r = await bacaJson(await hp.panggil(() => tambah(permintaanJson('/api/admin/periode', 'POST', isi))));
  if (r.isi?.id) data.periodeIds.push(r.isi.id);
  return r;
}
const kirimUbah = async (hp: Perangkat, id: number | string, isi: object) =>
  bacaJson(await hp.panggil(() => ubah(permintaanJson(`/api/admin/periode/${id}`, 'PATCH', isi), params({ id: String(id) }))));
const kirimHapus = async (hp: Perangkat, id: number | string) => bacaJson(await hp.panggil(() => hapus(permintaanJson(`/api/admin/periode/${id}`, 'DELETE'), params({ id: String(id) }))));
const punyaUji = async () => (await daftarPeriode()).filter((p) => data.periodeIds.includes(p.id));

beforeAll(async () => {
  sekolah = await data.buatSekolah();
  utama = await data.perangkatAdmin((await data.buatAdmin({ peran: 'UTAMA' })).id);
  adminGrup = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [sekolah.grup.id] })).id);
  wajibGanti = await data.perangkatAdmin((await data.buatAdmin({ peran: 'UTAMA', harusGantiPassword: true })).id);
});

afterAll(async () => {
  await data.bersihkan();
  await prisma.$disconnect();
});

describe('API periode semester', () => {
  let ganjilId: number;
  let genapId: number;

  it('hanya Admin Utama: tanpa login 401, Admin Grup dan akun wajib ganti password 403', async () => {
    for (const [hp, status] of [[new Perangkat(), 401], [adminGrup, 403], [wajibGanti, 403]] as const) {
      expect((await kirimTambah(hp, GANJIL)).status).toBe(status);
      expect((await kirimUbah(hp, ID_TIDAK_ADA, GANJIL)).status).toBe(status);
      expect((await kirimHapus(hp, ID_TIDAK_ADA)).status).toBe(status);
    }
    expect(data.periodeIds).toEqual([]);
  });

  it('tambah dua periode yang bersebelahan, tersimpan sebagai tanggal kalender yang sama persis', async () => {
    ganjilId = (await kirimTambah(utama, GANJIL)).isi.id;
    genapId = (await kirimTambah(utama, GENAP)).isi.id;
    expect(await punyaUji()).toEqual([
      { id: ganjilId, ...GANJIL },
      { id: genapId, ...GENAP },
    ]);
  });

  it('periodeSekarang mengikuti daftar, dan kembali ke hitungan Juli–Juni di luar daftar', async () => {
    expect(await periodeSekarang(new Date(`${T}-12-25T03:00:00Z`))).toEqual({ tahunAjaran: TA, semester: 'GENAP' });
    const diLuar = new Date(`${T + 1}-06-25T03:00:00Z`);
    expect(await periodeSekarang(diLuar)).toEqual(periodeDariTanggal(diLuar));
  });

  it('tahun ajaran dan semester yang sama, tumpang tindih, dan isian rusak ditolak', async () => {
    const kembar = await kirimTambah(utama, { ...GANJIL, mulai: `${T}-01-01`, selesai: `${T}-02-01` });
    expect(kembar).toMatchObject({ status: 409, isi: { pesan: `Periode ${TA} Ganjil sudah ada.` } });
    const bertumpuk = await kirimTambah(utama, { tahunAjaran: `${T + 1}/${T + 2}`, semester: 'GANJIL', mulai: `${T + 1}-06-20`, selesai: `${T + 1}-12-20` });
    expect(bertumpuk.status).toBe(409);
    expect(bertumpuk.isi.pesan).toContain(`${TA} Genap`);
    expect((await kirimTambah(utama, { ...GANJIL, semester: 'TENGAH' })).status).toBe(400);
    const rusak = new Request('http://uji/api/admin/periode', { method: 'POST', body: '{' });
    expect((await utama.panggil(() => tambah(rusak))).status).toBe(400);
  });

  it('ubah: rentang sendiri tidak dianggap tumpang tindih, rentang periode lain ditolak, id tidak ada 404', async () => {
    expect((await kirimUbah(utama, ganjilId, { ...GANJIL, mulai: `${T}-07-14` })).status).toBe(200);
    expect((await kirimUbah(utama, ganjilId, { ...GANJIL, selesai: `${T}-12-21` })).status).toBe(409);
    expect((await punyaUji())[0]).toMatchObject({ mulai: `${T}-07-14`, selesai: `${T}-12-20` });
    for (const id of [ID_TIDAK_ADA, 'abc', '0']) expect((await kirimUbah(utama, id, GANJIL)).status).toBe(404);
  });

  it('hapus, dan setiap perubahan tercatat di log', async () => {
    expect((await kirimHapus(utama, genapId)).status).toBe(200);
    expect((await kirimHapus(utama, genapId)).status).toBe(404);
    expect((await punyaUji()).map((p) => p.id)).toEqual([ganjilId]);
    const log = await prisma.logAktivitas.findMany({ where: { kode: 'PERIODE_DIUBAH', aktorTipe: 'ADMIN', aktorId: { in: data.adminIds.map(String) } }, orderBy: { id: 'asc' } });
    expect(log.map((l) => (l.data as { aksi: string }).aksi)).toEqual(['TAMBAH', 'TAMBAH', 'UBAH', 'HAPUS']);
  });

  it('empat permintaan bersamaan yang saling tumpang tindih: tepat satu tersimpan', async () => {
    // Tahun T + 4 termasuk dua tahun ajaran, jadi ada empat pasangan tahun ajaran + semester berbeda yang rentangnya bisa saling menimpa.
    const isi = [T + 3, T + 4].flatMap((ta) =>
      ['GANJIL', 'GENAP'].map((semester) => ({ tahunAjaran: `${ta}/${ta + 1}`, semester, mulai: `${T + 4}-02-01`, selesai: `${T + 4}-11-30` })),
    );
    // Buka beberapa koneksi lebih dulu. Tanpa ini permintaan pertama selesai sebelum koneksi lain siap, dan balapannya tidak pernah terjadi.
    await Promise.all(isi.map(() => prisma.$queryRaw`SELECT 1 FROM pg_sleep(0.1)`));
    const hasil = await utama.panggil(() => Promise.all(isi.map(async (x) => bacaJson(await tambah(permintaanJson('/api/admin/periode', 'POST', x))))));
    for (const r of hasil) if (r.isi?.id) data.periodeIds.push(r.isi.id);
    expect(hasil.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
  });
});

describe('periode di rekap dan leger mengikuti tanggal sesi Reguler', () => {
  it('susulan yang jatuh di semester berikutnya tetap masuk periode sesi Reguler-nya', async () => {
    const [A, B] = [T + 6, T + 7];
    const ta = `${A}/${B}`;
    const { paket } = await data.buatPaket(sekolah, SOAL_CAMPURAN);
    // Semester Ganjil uji berakhir 9 Desember, jadi 10 Desember sudah Genap (hitungan Juli–Juni masih menyebutnya Ganjil).
    for (const isi of [
      { tahunAjaran: ta, semester: 'GANJIL', mulai: `${A}-07-01`, selesai: `${A}-12-09` },
      { tahunAjaran: ta, semester: 'GENAP', mulai: `${A}-12-10`, selesai: `${B}-06-15` },
    ]) {
      expect((await kirimTambah(utama, isi)).status).toBe(200);
    }
    const jadwal = (iso: string) => ({ mulai: new Date(`${iso}T08:00:00+07:00`), selesai: new Date(`${iso}T09:00:00+07:00`) });
    const reguler = await data.buatSesi(sekolah.kelas.id, { paketId: paket.id, ...jadwal(`${A}-12-09`) });
    const susulan = await data.buatSesi(sekolah.kelas.id, { paketId: paket.id, sesiIndukId: reguler.id, ...jadwal(`${A}-12-10`) });
    const diLuar = await data.buatSesi(sekolah.kelas.id, { paketId: paket.id, ...jadwal(`${B}-06-16`) });
    const susulanDiLuar = await data.buatSesi(sekolah.kelas.id, { paketId: paket.id, sesiIndukId: reguler.id, ...jadwal(`${B}-06-17`) });
    const siswa = await data.buatSiswa(sekolah.kelas.id);
    for (const s of [reguler, susulan]) await data.buatPeserta(s.id, siswa.id, { kehadiran: 'TIDAK_HADIR' });

    const ganjil = { tahunAjaran: ta, semester: 'GANJIL' } as const;
    const genap = { tahunAjaran: ta, semester: 'GENAP' } as const;
    // Sesi 16 Juni di luar semua periode: jatuh ke hitungan Juli–Juni, dan muncul di peringatan Pengaturan.
    expect(await daftarPeriodeKelas(sekolah.kelas.id)).toEqual([genap, ganjil]);
    const luar = (await sesiDiLuarPeriode(await daftarPeriode())).map((d) => d.getTime());
    expect(luar).toContain(diLuar.mulai.getTime());
    // Susulan mengikuti periode induknya, jadi tidak diperingatkan walau tanggalnya sendiri di luar semua periode.
    expect(luar).not.toContain(susulanDiLuar.mulai.getTime());
    const leger = await legerKelas(sekolah.kelas.id, ganjil, 'PTS');
    expect(leger.kolom.map((k) => k.sesiId)).toEqual([reguler.id]);
    expect(leger.siswa.map((s) => s.id)).toEqual([siswa.id]);

    const kepala = async (isi: ExcelJS.Buffer) => {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(isi);
      const baris: Record<string, string> = {};
      wb.worksheets[0].eachRow((row) => {
        const nilai = (row.values as unknown[]).filter((v) => v != null).map(String);
        baris[nilai[0]] ??= nilai[nilai.length - 1];
      });
      return baris;
    };
    const rekap = await buatExcelRekap(susulan.id, sekolah.kelas.id, 'Uji');
    expect(await kepala(rekap.buffer)).toMatchObject({ 'Tahun ajaran / semester': `${ta} / Ganjil`, 'Jenis ujian': LABEL_JENIS_UJIAN.PTS });
    expect(rekap.nama).toMatch(new RegExp(`^Rekap_PTS_.*_${A}-${B}\\.xlsx$`));
    const xl = await buatExcelLeger(sekolah.kelas.id, ganjil, 'PTS', 'Uji');
    expect(await kepala(xl.buffer)).toMatchObject({ 'Tahun ajaran / semester': `${ta} Ganjil` });
    // Saran #10: "Leger" diganti "Daftar nilai" di nama berkas, nama lembar, dan judul.
    expect(xl.nama).toMatch(new RegExp(`^Daftar-Nilai_PTS_.*_${A}-${B}_Ganjil\\.xlsx$`));
    const buku = new ExcelJS.Workbook();
    await buku.xlsx.load(xl.buffer);
    expect(buku.worksheets.map((w) => w.name)).toEqual(['Daftar Nilai']);
    expect(buku.worksheets[0].getCell(1, 1).value).toBe(`Daftar Nilai ${LABEL_JENIS_UJIAN.PTS} ${sekolah.kelas.nama}`);
  });
});
