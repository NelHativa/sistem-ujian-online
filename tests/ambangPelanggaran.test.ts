import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// P3-21: ambang pelanggaran berat hanya didefinisikan sekali (AMBANG_PELANGGARAN_BERAT / pelanggaranBerat() di src/lib/kunciLayar.ts).
const akar = path.resolve(__dirname, '..');
const berkas = [
  ...readdirSync(path.join(akar, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => path.join('src', f)),
  'prisma/seed.ts',
];

describe('ambang pelanggaran berat (P3-21)', () => {
  it('tidak ada angka 3 yang ditulis langsung untuk pelanggaran, dan tidak ada konstanta ambang kedua', () => {
    const temuan = berkas.flatMap((f) => {
      const isi = readFileSync(path.join(akar, f), 'utf8');
      return isi
        .split('\n')
        .map((baris, i) => ({ f, i: i + 1, baris }))
        .filter(({ baris }) => /(pelanggaran|nPel|\bi)\b[^\n]{0,30}?(>=|<=|<|>)\s*3\b|≥ ?3|AMBANG_PELANGGAR\b/i.test(baris) && /pelanggar|nPel|SIRINE/i.test(baris));
    });
    expect(temuan.map(({ f, i, baris }) => `${f}:${i}: ${baris.trim()}`)).toEqual([]);
  });
});
