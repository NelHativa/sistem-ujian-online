import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { bacaSheetImpor, buatBerkasTemplat } from '../src/lib/excelImpor';
import { headerCocok, KOLOM_IMPOR, periksaBarisSiswa } from '../src/lib/imporDataMaster';

/** Bytes ke ArrayBuffer, bentuk yang diterima bacaSheetImpor (sama seperti hasil File.arrayBuffer() di route). */
async function keArrayBuffer(bytes: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  return new Blob([bytes]).arrayBuffer();
}

describe('templat dan pembacaan berkas impor (ExcelJS sungguhan)', () => {
  it('header templat siswa dan guru lolos pemeriksaan header', async () => {
    for (const jenis of ['siswa', 'guru'] as const) {
      const ab = await keArrayBuffer(await buatBerkasTemplat(jenis));
      const baris = await bacaSheetImpor(ab, KOLOM_IMPOR[jenis].length);
      expect(baris).toHaveLength(1);
      expect(headerCocok(baris?.[0] ?? [], jenis)).toBe(true);
    }
  });

  it('berkas yang tidak bisa dibaca menghasilkan null', async () => {
    expect(await bacaSheetImpor(await keArrayBuffer(new Uint8Array([1, 2, 3])), 7)).toBeNull();
  });

  it('galat rumus dan rumus tanpa hasil di berkas sungguhan dibaca sebagai teks', async () => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet('Data').addRow([{ error: '#N/A' }, { formula: 'VLOOKUP(1,A:B,2,0)', result: { error: '#N/A' } }, { formula: 'D1' }, { formula: '1+1', result: 2 }, null]);
    expect(await bacaSheetImpor(await keArrayBuffer(new Uint8Array(await wb.xlsx.writeBuffer())), 5)).toEqual([['#N/A', '#N/A', '=D1', '2', '']]);
  });

  it('NIS angka dibaca tanpa ".0", tanggal Date dibaca sebagai YYYY-MM-DD, dan baris lolos pemeriksaan', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Data');
    ws.addRow(KOLOM_IMPOR.siswa.map((k) => k.nama));
    ws.addRow([2024001, '', 'Budi Santoso', new Date(Date.UTC(2010, 4, 17)), 'L', 5, 'XI IPA 1']);
    const ab = await keArrayBuffer(new Uint8Array(await wb.xlsx.writeBuffer()));

    const baris = await bacaSheetImpor(ab, KOLOM_IMPOR.siswa.length);
    expect(baris?.[1]).toEqual(['2024001', '', 'Budi Santoso', '2010-05-17', 'L', '5', 'XI IPA 1']);

    const hasil = periksaBarisSiswa(baris?.slice(1) ?? [], {
      kelasPerNama: new Map([['XI IPA 1', { id: 1, dalamCakupan: true }]]),
      nisAda: new Set(),
      nisnAda: new Set(),
    });
    expect(hasil.galat).toEqual([]);
    expect(hasil.valid[0]?.data.tglLahir).toBe('20100517');
  });
});
