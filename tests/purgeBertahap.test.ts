import { describe, expect, it, vi } from 'vitest';
import { purgeBertahap } from '@/components/admin/data/purgeBertahap';
import type { HasilPurge } from '@/lib/purgeTahunAjaran';

/** Balasan satu permintaan purge: `n` sesi terhapus, `sisa` sesi masih siap. */
const balas = (n: number, sisa: number, fileGagal: string[] = []): { ok: true; isi: HasilPurge } => ({
  ok: true,
  isi: {
    dihapus: { sesi: n, jawaban: n * 10, lampiran: n, log: n * 3, koreksi: n },
    fileGagal,
    sisa: { tahunAjaran: '2101/2102', alasanTolak: null, siap: { sesi: sisa, jawaban: 0, lampiran: 0, log: 0, koreksi: 0 }, rentang: null, sudahDihapus: 0, dilewati: [] },
  },
});

describe('purge bertahap dari klien', () => {
  it('mengulang sampai tidak ada sisa, menjumlahkan hasil, dan melaporkan kemajuan', async () => {
    const kirim = vi.fn().mockResolvedValueOnce(balas(4, 5, ['a'])).mockResolvedValueOnce(balas(3, 2)).mockResolvedValueOnce(balas(2, 0, ['b']));
    const kemajuan: number[][] = [];
    const h = await purgeBertahap(kirim, (d, sisa) => kemajuan.push([d.sesi, sisa.siap.sesi]));
    expect(h).toEqual({ dihapus: { sesi: 9, jawaban: 90, lampiran: 9, log: 27, koreksi: 9 }, fileGagal: ['a', 'b'], pesan: null });
    expect(kemajuan).toEqual([[4, 5], [7, 2], [9, 0]]);
    expect(kirim).toHaveBeenCalledTimes(3);
  });

  it('berhenti dengan pesan bila satu permintaan tidak menghapus apa pun padahal masih ada sisa', async () => {
    const kirim = vi.fn().mockResolvedValueOnce(balas(4, 2)).mockResolvedValue(balas(0, 2));
    const h = await purgeBertahap(kirim, () => {});
    expect(h).toMatchObject({ dihapus: { sesi: 4 }, pesan: expect.stringContaining('2 sesi gagal diproses') });
    expect(kirim).toHaveBeenCalledTimes(2);
  });

  it('berhenti bila permintaan ditolak atau balasannya hilang, dan tetap menyebut yang sudah terhapus', async () => {
    const tolak = vi.fn().mockResolvedValueOnce(balas(4, 2)).mockResolvedValue({ ok: false, pesan: 'Harus login.' });
    expect(await purgeBertahap(tolak, () => {})).toMatchObject({ dihapus: { sesi: 4 }, pesan: 'Harus login.' });
    expect(tolak).toHaveBeenCalledTimes(2);
    const hilang = vi.fn().mockResolvedValue({ ok: false, pesan: 'Jaringan putus.', hilang: true });
    expect((await purgeBertahap(hilang, () => {})).pesan).toMatch(/Jaringan putus\. .*Hitung data/);
    expect(hilang).toHaveBeenCalledTimes(1);
  });
});
