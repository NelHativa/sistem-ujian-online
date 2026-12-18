import ExcelJS from 'exceljs';
import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { bacaSheetImpor } from '../src/lib/excelImpor';
import { buatTemplatKenaikan } from '../src/lib/excelKenaikan';
import { headerKenaikanCocok } from '../src/lib/kenaikanKelas';

const KELAS = ['X 1', 'XI IPA 1', 'XII IPA 1'].map((nama) => ({ nama, tingkat: nama.split(' ')[0] }));
const SISWA = Array.from({ length: 1000 }, (_, i) => ({ nis: `00${i}`, nisn: i % 10 ? `0${100_000_000 + i}` : null, nama: `Siswa ${i}`, kelas: 'X 1' }));

/** Isi satu berkas di dalam zip .xlsx, lewat direktori pusat zip (tanpa pustaka tambahan). */
function isiZip(zip: Buffer, nama: string) {
  for (let i = zip.indexOf('PK\x01\x02', 0, 'latin1'); i !== -1; i = zip.indexOf('PK\x01\x02', i + 4, 'latin1')) {
    if (zip.toString('utf8', i + 46, i + 46 + zip.readUInt16LE(i + 28)) !== nama) continue;
    const lokal = zip.readUInt32LE(i + 42);
    const awal = lokal + 30 + zip.readUInt16LE(lokal + 26) + zip.readUInt16LE(lokal + 28);
    const data = zip.subarray(awal, awal + zip.readUInt32LE(i + 20));
    return (zip.readUInt16LE(i + 10) === 8 ? inflateRawSync(data) : data).toString('utf8');
  }
  throw new Error(`${nama} tidak ada`);
}

describe('templat kenaikan kelas, 1000 siswa', () => {
  it('rentang dropdown tidak tumpang tindih dan mencakup semua baris', async () => {
    const xml = isiZip(Buffer.from(await buatTemplatKenaikan(SISWA, KELAS)), 'xl/worksheets/sheet1.xml');
    expect([...xml.matchAll(/sqref="([EF]\d+:[EF]\d+)"/g)].map((m) => m[1])).toEqual(['E2:E1001', 'F2:F1001']);
    expect(xml).toContain('<autoFilter ref="A1:F1001"/>');
    expect(xml).toContain('<formula1>&quot;Naik kelas,Tinggal kelas,Lulus,Pindah,Keluar&quot;</formula1>');
    expect(xml).toContain('<formula1>&apos;Daftar kelas&apos;!$A$2:$A$4</formula1>');
  });

  it('dibaca kembali sama: teks berawalan nol utuh, Status dan Kelas baru kosong, daftar kelas lengkap', async () => {
    const berkas = await buatTemplatKenaikan(SISWA, KELAS);
    const [header, ...baris] = (await bacaSheetImpor(berkas, 6))!;
    expect(headerKenaikanCocok(header)).toBe(true);
    expect(baris).toEqual(SISWA.map((s) => [s.nis, s.nisn ?? '', s.nama, s.kelas, '', '']));
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(berkas);
    const daftar = wb.getWorksheet('Daftar kelas')!;
    expect([2, 3, 4].map((r) => daftar.getRow(r).getCell(1).value)).toEqual(KELAS.map((k) => k.nama));
    expect(wb.getWorksheet('Data')!.getCell('F1001').dataValidation.type).toBe('list');
  });
});
