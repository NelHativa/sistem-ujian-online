import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// P3-09: alias `@/` sama dengan `paths` di tsconfig.json, supaya test bisa mengimpor route dan modul yang memakai `@/`
// (dasar test hak akses Gusti #15 / Raka #20 dan test integrasi Jo #10).
export default defineConfig({
  resolve: {
    alias: [{ find: /^@\//, replacement: fileURLToPath(new URL('./src/', import.meta.url)) }],
  },
  // tsconfig memakai jsx "preserve" (diolah Next); di sini JSX diolah sendiri supaya halaman bisa dipanggil dari test.
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
