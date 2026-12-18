import { describe, expect, it } from 'vitest';
import { cariBentrok, waktuBeririsan, type JadwalSesi, type SesiAda } from '@/lib/bentrokSesi';

// Raka #11: deteksi bentrok jadwal massal dan form satu sesi (murni, tanpa database).
const jam = (j: number, m = 0) => new Date(Date.UTC(2031, 0, 10, j, m));
const baris = (o: Partial<JadwalSesi> = {}): JadwalSesi => ({ paketId: 1, mulai: jam(1), selesai: jam(2), kelasIds: [10], pengawasIds: [], ...o });
const ada = (o: Partial<SesiAda> = {}): SesiAda => ({ id: 500, ...baris(), ...o });

describe('waktuBeririsan', () => {
  it('irisan sebagian, bersarang, dan sama persis', () => {
    expect(waktuBeririsan({ mulai: jam(1), selesai: jam(3) }, { mulai: jam(2), selesai: jam(4) })).toBe(true);
    expect(waktuBeririsan({ mulai: jam(1), selesai: jam(5) }, { mulai: jam(2), selesai: jam(3) })).toBe(true);
    expect(waktuBeririsan({ mulai: jam(1), selesai: jam(2) }, { mulai: jam(1), selesai: jam(2) })).toBe(true);
  });
  it('bersebelahan persis (selesai = mulai) bukan irisan', () => {
    expect(waktuBeririsan({ mulai: jam(1), selesai: jam(2) }, { mulai: jam(2), selesai: jam(3) })).toBe(false);
    expect(waktuBeririsan({ mulai: jam(2), selesai: jam(3) }, { mulai: jam(1), selesai: jam(2) })).toBe(false);
  });
  it('terpisah jauh', () => {
    expect(waktuBeririsan({ mulai: jam(1), selesai: jam(2) }, { mulai: jam(5), selesai: jam(6) })).toBe(false);
  });
});

describe('cariBentrok antar baris', () => {
  it('kelas yang sama di dua baris beririsan: keduanya diberi tahu', () => {
    const hasil = cariBentrok([baris({ paketId: 1 }), baris({ paketId: 2, mulai: jam(1, 30), selesai: jam(3) })], []);
    expect(hasil[0]).toEqual([{ jenis: 'KELAS', id: 10, dengan: { baris: 1 } }]);
    expect(hasil[1]).toEqual([{ jenis: 'KELAS', id: 10, dengan: { baris: 0 } }]);
  });
  it('kelas berbeda atau waktu bersebelahan tidak bentrok', () => {
    expect(cariBentrok([baris(), baris({ kelasIds: [11], paketId: 2 })], [])).toEqual([[], []]);
    expect(cariBentrok([baris(), baris({ paketId: 2, mulai: jam(2), selesai: jam(3) })], [])).toEqual([[], []]);
  });
  it('pengawas yang sama di dua baris beririsan', () => {
    const hasil = cariBentrok([baris({ pengawasIds: [7, 8] }), baris({ kelasIds: [11], paketId: 2, pengawasIds: [8, 9] })], []);
    expect(hasil[0]).toEqual([{ jenis: 'PENGAWAS', id: 8, dengan: { baris: 1 } }]);
    expect(hasil[1]).toEqual([{ jenis: 'PENGAWAS', id: 8, dengan: { baris: 0 } }]);
  });
  it('dua baris yang sama persis (paket, kelas, jam) adalah duplikat', () => {
    const hasil = cariBentrok([baris(), baris()], []);
    expect(hasil[0].some((b) => b.jenis === 'DUPLIKAT' && 'baris' in b.dengan && b.dengan.baris === 1)).toBe(true);
    expect(hasil[1].some((b) => b.jenis === 'DUPLIKAT')).toBe(true);
  });
  it('kelas sama dan jam sama tetapi paket berbeda: bentrok kelas, bukan duplikat', () => {
    const hasil = cariBentrok([baris(), baris({ paketId: 2 })], []);
    expect(hasil[0].map((b) => b.jenis)).toEqual(['KELAS']);
  });
  it('kumpulan kelas yang berbeda bukan duplikat', () => {
    const hasil = cariBentrok([baris({ kelasIds: [10, 11] }), baris({ kelasIds: [10] })], []);
    expect(hasil[0].map((b) => b.jenis)).toEqual(['KELAS']);
  });
});

describe('cariBentrok terhadap sesi yang sudah ada', () => {
  it('kelas dan pengawas yang sama pada waktu beririsan', () => {
    const hasil = cariBentrok([baris({ paketId: 2, mulai: jam(1, 30), selesai: jam(2, 30), pengawasIds: [7] })], [ada({ pengawasIds: [7] })]);
    expect(hasil[0]).toEqual([
      { jenis: 'KELAS', id: 10, dengan: { sesiId: 500 } },
      { jenis: 'PENGAWAS', id: 7, dengan: { sesiId: 500 } },
    ]);
  });
  it('sesi yang sudah ada tetapi tidak beririsan atau beda kelas diabaikan', () => {
    expect(cariBentrok([baris()], [ada({ mulai: jam(2), selesai: jam(3) }), ada({ kelasIds: [99] })])).toEqual([[]]);
  });
  it('sesi yang sama persis (paket, kelas, jam) adalah duplikat', () => {
    const hasil = cariBentrok([baris()], [ada()]);
    expect(hasil[0].map((b) => b.jenis)).toContain('DUPLIKAT');
  });
  it('tanpa baris menghasilkan daftar kosong', () => {
    expect(cariBentrok([], [ada()])).toEqual([]);
  });
});
