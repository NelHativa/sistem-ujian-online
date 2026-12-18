import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { KODE_LOG, LABEL_LOG as LABEL_SUMBER, labelSingkat } from '@/lib/labelAktivitas';
import { KODE_CATATAN_LAMA, KODE_PELANGGARAN, LABEL_LOG } from '@/lib/log';

// P3-31: satu kamus kode log untuk label lengkap (lini masa, Excel) dan label singkat (kolom Aktivitas di Pantau).
describe('kamus kode log (P3-31)', () => {
  it('LABEL_LOG di log.ts adalah kamus yang sama, bukan salinan', () => {
    expect(LABEL_LOG).toBe(LABEL_SUMBER);
    expect(Object.keys(LABEL_LOG)).toEqual(Object.keys(KODE_LOG));
    for (const [kode, k] of Object.entries(KODE_LOG)) expect(LABEL_LOG[kode]).toBe(k.label);
  });

  it('label singkat memakai label lengkap bila tidak ditulis, lalu kode mentah untuk kode yang tidak dikenal', () => {
    expect(labelSingkat('KELUAR_TAB')).toBe('Keluar tab');
    expect(labelSingkat('NILAI_DIUBAH')).toBe(LABEL_LOG.NILAI_DIUBAH);
    expect(labelSingkat('KODE_ASING')).toBe('KODE_ASING');
  });

  it('kode pelanggaran dan catatan lama ada di kamus', () => {
    for (const kode of [...KODE_PELANGGARAN, ...KODE_CATATAN_LAMA]) expect(KODE_LOG[kode]).toBeDefined();
  });

  it('modul kamus aman untuk bundel klien: tidak mengimpor apa pun', () => {
    const isi = readFileSync(path.resolve(__dirname, '../src/lib/labelAktivitas.ts'), 'utf8');
    expect(isi).not.toMatch(/^\s*import\s/m);
  });
});
