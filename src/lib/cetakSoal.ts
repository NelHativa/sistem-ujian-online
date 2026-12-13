// Saran #2 (docs/PERMASALAHAN-DAN-SARAN.md): guru mengekspor soal ke PDF (lewat dialog cetak browser)
// untuk dibahas bersama siswa setelah ujian. Modul murni: dipakai halaman cetak, editor paket, dan test.

/** Huruf opsi di lembar cetak, sama dengan urutan opsi di paket (bukan urutan acak per siswa). */
export const HURUF_OPSI = ['A', 'B', 'C', 'D', 'E', 'F'];

/**
 * Alasan PDF soal belum boleh dibuat, atau null bila boleh. Syaratnya paket Final dan setiap sesi ujian yang memakainya
 * sudah ditutup, supaya soal tidak terbagi sebelum atau selama ujian. Sesi susulan baru membuat PDF tertutup lagi.
 */
export function alasanTolakCetakSoal(p: { status: string; sesi: { ditutupAt: Date | null }[] }): string | null {
  if (p.status !== 'FINAL') return 'Paket masih Draf. PDF soal tersedia setelah paket difinalkan dan ujiannya selesai.';
  if (p.sesi.length === 0) return 'Paket belum dipakai di sesi ujian mana pun. PDF soal tersedia setelah ujiannya selesai.';
  const belum = p.sesi.filter((s) => !s.ditutupAt).length;
  if (belum > 0) return `${belum} sesi ujian dengan paket ini belum selesai. PDF soal tersedia setelah semua sesinya ditutup.`;
  return null;
}

/** Kunci jawaban untuk lembar cetak: huruf opsi benar (PG/PGK), teks opsi benar (BS, seperti analisis butir), null untuk esai. */
export function kunciSoal(s: { tipe: string; opsi: { teks: string; benar: boolean }[] }): string | null {
  if (s.tipe === 'ESAI') return null;
  if (s.tipe === 'BS') return s.opsi.find((o) => o.benar)?.teks ?? null;
  return s.opsi.flatMap((o, i) => (o.benar ? [HURUF_OPSI[i]] : [])).join(', ');
}

/** URL gambar soal untuk server component. Padanan srcGambar() di TampilanSoal.tsx, yang tidak bisa dipanggil dari server ('use client'). */
export function urlGambarSoal(nama: string) {
  return `/api/gambar/${encodeURIComponent(nama)}`;
}
