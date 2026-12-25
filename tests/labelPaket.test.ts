import { describe, expect, it } from 'vitest';
import { labelPaket } from '@/lib/labelPaket';

// Saran #11: teks pilihan paket di Buat sesi, Ubah sesi, dan Jadwal massal cukup "judul - guru".
const rina = { id: 1, judul: 'PAS Biologi Kelas XI', guru: 'Rina Simanjuntak, S.Pd.', status: 'DRAF', soal: 8 };
const budi = { id: 2, judul: 'PAS Matematika Kelas XI', guru: 'Budi Santoso, S.Pd.', status: 'FINAL', soal: 20 };

describe('labelPaket', () => {
  it('hanya judul dan nama guru', () => {
    expect([...labelPaket([rina, budi]).values()]).toEqual([
      'PAS Biologi Kelas XI - Rina Simanjuntak, S.Pd.',
      'PAS Matematika Kelas XI - Budi Santoso, S.Pd.',
    ]);
  });

  it('paket yang judul dan gurunya sama persis diberi pembeda, paket lain tidak', () => {
    const kembar = { ...rina, id: 3, status: 'FINAL', soal: 10 };
    const label = labelPaket([rina, budi, kembar]);
    expect(label.get(1)).toBe('PAS Biologi Kelas XI - Rina Simanjuntak, S.Pd. (Draf, 8 soal)');
    expect(label.get(2)).toBe('PAS Matematika Kelas XI - Budi Santoso, S.Pd.');
    expect(label.get(3)).toBe('PAS Biologi Kelas XI - Rina Simanjuntak, S.Pd. (Final, 10 soal)');
  });

  it('judul sama dari guru berbeda tidak perlu pembeda', () => {
    const label = labelPaket([rina, { ...rina, id: 4, guru: 'Budi Santoso, S.Pd.' }]);
    expect(label.get(1)).toBe('PAS Biologi Kelas XI - Rina Simanjuntak, S.Pd.');
    expect(label.get(4)).toBe('PAS Biologi Kelas XI - Budi Santoso, S.Pd.');
  });
});
