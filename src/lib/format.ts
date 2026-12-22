const TZ = 'Asia/Jakarta';

export function jam(d: Date | string | null | undefined, detik = false) {
  if (!d) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    ...(detik ? { second: '2-digit' } : {}),
    hour12: false,
  })
    .format(new Date(d))
    .replace(/\./g, ':');
}

export function tanggal(d: Date | string | null | undefined) {
  if (!d) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(d));
}

export function tanggalPendek(d: Date | string | null | undefined) {
  if (!d) return '—';
  return new Intl.DateTimeFormat('id-ID', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' }).format(
    new Date(d),
  );
}

export function tanggalJam(d: Date | string | null | undefined) {
  if (!d) return '—';
  return `${tanggalPendek(d)} ${jam(d)}`;
}

/** Tanggal ISO (YYYY-MM-DD) di zona WIB. */
export function isoTanggalWIB(d: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
}

/** Angka dengan paling banyak 2 desimal dan koma desimal (2,67). Untuk skor yang bisa pecahan: skor sebagian PGK, poin esai. */
export function angkaDesimal(x: number) {
  return String(Math.round(x * 100) / 100).replace('.', ',');
}

/** Angka dengan tepat 2 desimal dan koma (0,50; -0,25), untuk indeks analisis butir. */
export function desimal2(x: number) {
  return x.toFixed(2).replace('.', ',');
}

/** Isian angka dari guru: koma atau titik desimal ("1,5" = "1.5" = 1.5). Kosong → null; isian rusak → NaN (jangan dikirim sebagai 0). */
export function bacaAngkaDesimal(teks: string): number | null {
  const t = teks.trim().replace(',', '.');
  if (t === '') return null;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : Number.NaN;
}

/** Angka untuk mengisi kolom isian: koma desimal tanpa pembulatan, supaya menyimpan ulang tidak mengubah nilai (1.234 → "1,234"). */
export function isianAngka(x: number) {
  return String(x).replace('.', ',');
}

/** Ukuran berkas untuk tampilan: 420 KB, 1,2 MB. */
export function ukuranBerkas(byte: number) {
  if (byte < 1024 * 1024) return `${Math.max(1, Math.round(byte / 1024))} KB`;
  return `${(byte / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

/** Inisial nama tanpa gelar: "Drs. Hotman Siregar, M.Pd." → "HS". Nama satu kata menghasilkan satu huruf. */
export function inisial(nama: string) {
  const kata = nama.split(',')[0].split(/\s+/).filter(Boolean);
  // Kata berakhiran titik adalah gelar atau singkatan ("Drs.", "Hj.", "M."), dilewati selama masih ada kata lain.
  const utuh = kata.filter((k) => !k.endsWith('.'));
  const dipakai = utuh.length ? utuh : kata.slice(0, 1);
  return [dipakai[0], ...dipakai.slice(1).slice(-1)].map((k) => k?.[0] ?? '').join('').toUpperCase();
}

/** Tahun kalender di WIB (mis. untuk teks hak cipta), tidak bergantung zona proses. */
export function tahunWIB(d: Date) {
  return new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric' }).format(d);
}

export function durasi(detik: number) {
  const s = Math.max(0, Math.round(detik));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const LABEL_KEHADIRAN: Record<string, string> = {
  BELUM: 'Belum masuk',
  HADIR: 'Hadir',
  TERLAMBAT: 'Terlambat',
  TIDAK_HADIR: 'Tidak hadir',
};

export const LABEL_CARA_KUMPUL: Record<string, string> = {
  MANUAL: 'Manual',
  OTOMATIS: 'Otomatis',
  PAKSA_ADMIN: 'Dipaksa admin',
};

export const LABEL_TIPE_SOAL: Record<string, string> = {
  PG: 'Pilihan ganda',
  PGK: 'Pilihan ganda kompleks',
  BS: 'Benar/Salah',
  ESAI: 'Esai',
};

export const LABEL_JENIS_UJIAN: Record<string, string> = {
  PTS: 'PTS',
  PAS: 'PAS',
  PAT: 'PAT',
  US: 'Ujian Sekolah',
};
