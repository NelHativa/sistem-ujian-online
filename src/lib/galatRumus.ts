const GALAT_EXCEL = /^#(N\/A|REF!|VALUE!|NAME\?|DIV\/0!|NUM!|NULL!|SPILL!|CALC!)$/;

/**
 * Pesan untuk sel pertama yang berisi galat rumus ("#N/A") atau rumus tanpa hasil ("=A1"), atau null. Teksnya berasal dari `nilaiSel()`.
 * Dipakai impor data master dan kenaikan kelas, supaya barisnya ditolak dan tidak dibaca sebagai kosong atau sebagai nama.
 */
export function pesanGalatRumus(sel: readonly string[], kolom: readonly { nama: string }[]): string | null {
  for (const [i, k] of kolom.entries()) {
    const isi = (sel[i] ?? '').trim();
    if (isi.startsWith('=') || GALAT_EXCEL.test(isi)) return `Kolom ${k.nama} berisi rumus yang gagal (${isi}). Ganti dengan isian biasa.`;
  }
  return null;
}
