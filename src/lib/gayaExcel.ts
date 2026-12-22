// Gaya bersama semua berkas Excel buatan sistem: rekap, leger, ekspor nilai, dan templat impor (P3-33).
// Tanpa akses DB, supaya templat tetap bisa dibuat dan dites tanpa database. Nama sekolah dari Pengaturan dikirim pemanggil.
import ExcelJS from 'exceljs';

/** Warna navy sekolah dalam format ARGB ExcelJS, sama dengan `navy` di Tailwind. */
export const NAVY_EXCEL = 'FF1E3A8A';

/** Nama sekolah bila pemanggil tidak memuat Pengaturan (templat kosong); sama dengan default `Pengaturan.namaSekolah`. */
const NAMA_SEKOLAH_BAWAAN = 'SMAS Bina Taruna';

/** Buku kerja baru dengan metadata pembuat. Ekspor yang sudah memuat Pengaturan mengirim `namaSekolah`-nya. */
export function bukuKerja(namaSekolah = NAMA_SEKOLAH_BAWAAN) {
  const wb = new ExcelJS.Workbook();
  wb.creator = `Ujian ${namaSekolah}`;
  wb.created = new Date();
  return wb;
}

/**
 * Baris kepala tabel: teks putih tebal di atas navy, rata tengah dan terbungkus.
 * `tinggi` baris (default 24) dan `garis` tepi tipis per sel (dipakai rekap yang dicetak).
 */
export function gayaKepala(baris: ExcelJS.Row, { tinggi = 24, garis = false }: { tinggi?: number; garis?: boolean } = {}) {
  baris.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_EXCEL } };
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    if (garis) c.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
  });
  baris.height = tinggi;
}

/** Judul besar di baris pertama lembar (rekap, leger). */
export const FONT_JUDUL: Partial<ExcelJS.Font> = { bold: true, size: 14, color: { argb: NAVY_EXCEL } };
