import { rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Raka #14: halaman dan API kesehatan sistem. Hanya membaca; folder unggahan diarahkan ke folder sementara sebelum modul dimuat.
const folderUji = await vi.hoisted(async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const p = await import('node:path');
  const folder = fs.mkdtempSync(p.join(os.tmpdir(), 'ujian-sehat-'));
  process.env.UPLOAD_DIR = folder;
  return folder;
});
vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

import HalamanKesehatan from '@/app/admin/(app)/kesehatan/page';
import { GET } from '@/app/api/admin/kesehatan/route';
import { dataKesehatan } from '@/lib/kesehatan';
import { DataUji, Perangkat, bacaJson } from './bantu';

const data = new DataUji('sehat');
let utama: Perangkat;
let grup: Perangkat;

beforeAll(async () => {
  const sekolah = await data.buatSekolah();
  utama = await data.perangkatAdmin((await data.buatAdmin({ peran: 'UTAMA' })).id);
  grup = await data.perangkatAdmin((await data.buatAdmin({ peran: 'GRUP', grupIds: [sekolah.grup.id] })).id);
  writeFileSync(path.join(folderUji, 'a.bin'), Buffer.alloc(1000));
});

afterAll(async () => {
  await data.bersihkan();
  rmSync(folderUji, { recursive: true, force: true });
});

describe('kesehatan sistem', () => {
  it('API hanya untuk Admin Utama', async () => {
    expect((await new Perangkat().panggil(() => GET())).status).toBe(401);
    expect((await grup.panggil(() => GET())).status).toBe(403);
  });

  it('semua pemeriksaan terisi; ukuran folder unggahan disimpan sementara, tidak dipindai ulang di setiap permintaan', async () => {
    const r = await bacaJson(await utama.panggil(() => GET()));
    expect(r.status).toBe(200);
    for (const k of ['penjadwal', 'siswaOnline', 'sesi', 'database', 'unggahan', 'disk', 'migrasi']) expect(r.isi[k], k).toMatchObject({ ok: true });
    expect(r.isi.unggahan.nilai).toMatchObject({ ukuran: 1000, jumlahFile: 1 });
    expect(r.isi.database.nilai.ukuran).toBeGreaterThan(0);
    expect(r.isi.disk.nilai.total).toBeGreaterThan(0);
    expect(r.isi.migrasi.nilai.terakhir).toMatch(/^\d{14}_/);
    expect(r.isi.proses.versiNode).toBe(process.version);

    writeFileSync(path.join(folderUji, 'b.bin'), Buffer.alloc(500));
    expect((await dataKesehatan()).unggahan).toMatchObject({ ok: true, nilai: { ukuran: 1000, jumlahFile: 1 } });
    expect((await dataKesehatan(new Date(Date.now() + 5 * 60_000))).unggahan).toMatchObject({ ok: true, nilai: { ukuran: 1500, jumlahFile: 2 } });
  });

  it('halaman tampil untuk Admin Utama dengan baris backup', async () => {
    const html = renderToStaticMarkup(await utama.panggil(() => HalamanKesehatan()));
    expect(html).toContain('Kesehatan sistem');
    expect(html).toContain('Backup');
    expect(html).toContain('docs/DEPLOY-VPS.md');
  });

  it('halaman 404 bagi Admin Grup dan bagi yang belum login', async () => {
    await expect(grup.panggil(() => HalamanKesehatan())).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/);
    await expect(new Perangkat().panggil(() => HalamanKesehatan())).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/);
  });
});
