import { describe, expect, it } from 'vitest';
import { isoTanggalWIB, jam, tahunWIB, tanggal, tanggalJam, tanggalPendek } from '../src/lib/format';

// Semua asersi memakai instan UTC eksplisit, sehingga hasilnya sama dengan TZ=UTC maupun TZ=Asia/Jakarta.
describe('format waktu selalu WIB (WAKTU)', () => {
  it('00:30 UTC tampil 07:30 WIB pada hari yang sama', () => {
    expect(jam('2026-12-07T00:30:00Z')).toBe('07:30');
    expect(tanggal('2026-12-07T00:30:00Z')).toContain('7 Desember 2026');
  });

  it('17:30 UTC pada 6 Des sudah 7 Des di WIB', () => {
    const d = new Date('2026-12-06T17:30:00Z');
    expect(isoTanggalWIB(d)).toBe('2026-12-07');
    expect(tanggalPendek(d)).toBe('07 Des 2026');
    expect(jam(d)).toBe('00:30');
    expect(tanggalJam(d)).toBe('07 Des 2026 00:30');
  });

  it('tengah malam WIB tampil 00:00, bukan 24:00', () => {
    expect(jam('2026-12-06T17:00:00Z')).toBe('00:00');
  });

  it('tahun berganti di WIB lebih dulu dibanding UTC', () => {
    expect(tahunWIB(new Date('2026-12-31T17:30:00Z'))).toBe('2027');
    expect(tahunWIB(new Date('2026-12-31T10:00:00Z'))).toBe('2026');
  });
});

// P3-29/P3-39: berkas ini memakai helper WIB dari format.ts, bukan Intl atau selisih +7 jam sendiri.
describe('satu sumber format WIB (P3-29, P3-39)', () => {
  it.each(['src/components/admin/Pantau.tsx', 'src/components/admin/FormSusulan.tsx', 'src/lib/validasiSesi.ts', 'src/lib/periode.ts', 'src/lib/aturanPeriode.ts'])(
    '%s tanpa Intl.DateTimeFormat dan tanpa selisih WIB manual',
    async (berkas) => {
      const { readFileSync } = await import('node:fs');
      const isi = readFileSync(new URL(`../${berkas}`, import.meta.url), 'utf8');
      expect(isi).not.toMatch(/Intl\.DateTimeFormat|SELISIH_WIB|7 \* 60 \* 60_000|7 \* 3600_000/);
    },
  );

  it('jam() di tengah malam WIB tetap 00:00 (dipakai validasi waktuWIB dan isian jam form)', () => {
    expect(jam('2026-01-01T17:00:00Z')).toBe('00:00');
  });
});
