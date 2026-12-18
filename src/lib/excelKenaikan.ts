// Templat Excel kenaikan kelas (Raka #9): sheet Data untuk diisi, Daftar kelas sebagai sumber dropdown, dan Petunjuk.
import ExcelJS from 'exceljs';
import { gayaKepala } from './excelImpor';
import { BATAS_BARIS_KENAIKAN, DAFTAR_STATUS_KENAIKAN, KOLOM_KENAIKAN, LABEL_KENAIKAN } from './kenaikanKelas';

const SHEET_KELAS = 'Daftar kelas';

export type BarisTemplat = { nis: string; nisn: string | null; nama: string; kelas: string };

/** Nama sheet pertama harus "Data", karena itulah yang dibaca `bacaSheetImpor()`. Status siswa dan Kelas baru sengaja kosong untuk diisi sekolah. */
export async function buatTemplatKenaikan(siswa: readonly BarisTemplat[], kelas: readonly { nama: string; tingkat: string }[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Ujian SMAS Bina Taruna';
  wb.created = new Date();

  const data = wb.addWorksheet('Data');
  // Semua kolom bertipe teks, supaya NIS/NISN berawalan nol tidak berubah menjadi angka.
  data.columns = KOLOM_KENAIKAN.map((k) => ({ header: k.nama, width: k.lebar, style: { numFmt: '@' } }));
  gayaKepala(data.getRow(1));
  data.views = [{ state: 'frozen', ySplit: 1 }];
  const pilihan = (formula: string, pesan: string): ExcelJS.DataValidation => ({
    type: 'list',
    allowBlank: true,
    formulae: [formula],
    showErrorMessage: true,
    errorStyle: 'stop',
    errorTitle: 'Isian tidak dikenal',
    error: pesan,
  });
  const status = pilihan(`"${DAFTAR_STATUS_KENAIKAN.map((s) => LABEL_KENAIKAN[s]).join(',')}"`, 'Pilih Status siswa dari daftar.');
  const kelasBaru = pilihan(`'${SHEET_KELAS}'!$A$2:$A$${Math.max(2, kelas.length + 1)}`, `Pilih Kelas baru dari daftar (sheet ${SHEET_KELAS}).`);
  for (const s of siswa) data.addRow([s.nis, s.nisn ?? '', s.nama, s.kelas]);
  // Satu rentang per kolom. Bila diisi per sel, ExcelJS menulis rentang yang tumpang tindih (E10:E… dan E2:E…), yang bisa dianggap rusak oleh Excel.
  const { dataValidations } = data as ExcelJS.Worksheet & { dataValidations: { add(rentang: string, validasi: ExcelJS.DataValidation): void } };
  const akhir = Math.max(2, siswa.length + 1);
  // Sampai baris terakhir, supaya pengurutan lewat filter selalu memindahkan satu baris utuh.
  data.autoFilter = `A1:F${akhir}`;
  dataValidations.add(`E2:E${akhir}`, status);
  dataValidations.add(`F2:F${akhir}`, kelasBaru);

  const daftar = wb.addWorksheet(SHEET_KELAS);
  daftar.columns = [
    { header: 'Kelas', width: 18, style: { numFmt: '@' } },
    { header: 'Tingkat', width: 10 },
  ];
  gayaKepala(daftar.getRow(1));
  for (const k of kelas) daftar.addRow([k.nama, k.tingkat]);

  const petunjuk = wb.addWorksheet('Petunjuk');
  petunjuk.columns = [{ width: 16 }, { width: 90 }];
  gayaKepala(petunjuk.addRow(['Kolom', 'Keterangan']));
  for (const k of KOLOM_KENAIKAN) petunjuk.addRow([k.nama, k.keterangan]).alignment = { vertical: 'top', wrapText: true };
  petunjuk.addRow([]);
  petunjuk.addRow(['Catatan']).font = { bold: true };
  [
    'Isi Status siswa untuk setiap baris. Siswa yang barisnya dihapus tidak diubah, dan akan disebut saat pratinjau.',
    'Bila kelas tujuan belum ada di daftar, tambahkan dulu di Data master, lalu unduh templat lagi.',
    'Bila ada satu baris bergalat, tidak ada data yang diubah. Perbaiki barisnya, lalu unggah ulang.',
    `Maksimal ${BATAS_BARIS_KENAIKAN} baris dan 2 MB per berkas.`,
  ].forEach((teks) => petunjuk.addRow(['', teks]));

  return wb.xlsx.writeBuffer();
}
