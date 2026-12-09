import ExcelJS from 'exceljs';
import { KOLOM_IMPOR, nilaiSel, type JenisImpor } from './imporDataMaster';

const NAVY = 'FF1E3A8A';

/**
 * Membaca sheet "Data" (atau sheet pertama) dan mengembalikan semua baris, header di indeks 0, sebagai teks. Null bila berkas tidak bisa dibaca.
 * Tipe ArrayBuffer dipakai karena tipe Buffer di typings ExcelJS tidak cocok dengan Buffer Node; JSZip di dalamnya menerima keduanya.
 */
export async function bacaSheetImpor(berkas: ArrayBuffer, jumlahKolom: number): Promise<string[][] | null> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(berkas);
  } catch {
    return null;
  }
  const ws = wb.getWorksheet('Data') ?? wb.worksheets[0];
  if (!ws) return null;
  const baris: string[][] = [];
  for (let r = 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    baris.push(Array.from({ length: jumlahKolom }, (_, i) => nilaiSel(row.getCell(i + 1).value)));
  }
  return baris;
}

/** Templat: sheet Data berisi header saja, dan sheet Petunjuk berisi penjelasan tiap kolom beserta contohnya. */
export async function buatBerkasTemplat(jenis: JenisImpor): Promise<Uint8Array<ArrayBuffer>> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Ujian SMAS Bina Taruna';
  wb.created = new Date();
  const kolom = KOLOM_IMPOR[jenis];

  const data = wb.addWorksheet('Data');
  // Kolom nomor induk dan NIS dibuat format teks, supaya angka dengan nol di depan tidak hilang.
  data.columns = kolom.map((k) => ({ header: k.nama, width: k.lebar, style: k.teksSaja ? { numFmt: '@' } : {} }));
  gayaKepala(data.getRow(1));
  data.views = [{ state: 'frozen', ySplit: 1 }];

  const petunjuk = wb.addWorksheet('Petunjuk');
  petunjuk.columns = [{ width: 16 }, { width: 84 }, { width: 22 }];
  gayaKepala(petunjuk.addRow(['Kolom', 'Keterangan', 'Contoh isi']));
  kolom.forEach((k) => {
    petunjuk.addRow([k.nama, k.keterangan, k.contoh]).alignment = { vertical: 'top', wrapText: true };
  });
  petunjuk.addRow([]);
  petunjuk.addRow(['Catatan']).font = { bold: true };
  petunjuk.addRow(['Impor hanya menambah data baru. Baris yang NIS, NISN, atau nomor induknya sudah ada dilaporkan sebagai galat, dan data lama tidak diubah.']);
  petunjuk.addRow(['Bila ada satu baris bergalat, tidak ada data yang disimpan. Perbaiki baris tersebut, lalu unggah ulang berkasnya.']);
  petunjuk.addRow(['Maksimal 1000 baris data per impor. Hapus baris kosong di bawah data sebelum mengunggah.']);

  return new Uint8Array(await wb.xlsx.writeBuffer());
}

function gayaKepala(baris: ExcelJS.Row) {
  baris.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });
  baris.height = 24;
}
