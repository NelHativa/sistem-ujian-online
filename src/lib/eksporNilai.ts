// Ekspor nilai satu tahun ajaran (Raka #9), dianjurkan sebelum kenaikan kelas dan purge. Tidak memuat soal maupun jawaban.
import ExcelJS from 'exceljs';
import { LABEL_SEMESTER } from './aturanPeriode';
import { pilihPesertaPerSiswa } from './aturanNilai';
import { prisma } from './db';
import { gayaKepala } from './excelImpor';
import { LABEL_JENIS_UJIAN, tanggalPendek } from './format';
import { keluargaTahunAjaran } from './keluargaSesi';

const KOLOM = [
  ['NISN', 14],
  ['NIS', 14],
  ['Nama', 32],
  ['Kelas', 14],
  ['Mata pelajaran', 24],
  ['Jenis ujian', 16],
  ['Semester', 11],
  ['Tanggal ujian', 15],
  ['Nilai akhir', 11],
  ['Keterangan', 16],
] as const;

export type BarisNilaiTahun = {
  nisn: string;
  nis: string;
  nama: string;
  kelas: string;
  mapel: string;
  jenis: string;
  semester: string;
  tanggal: string;
  nilaiAkhir: number | null;
  keterangan: '' | 'Tidak hadir' | 'Belum dinilai';
};

/** Satu baris per siswa per keluarga sesi (reguler + susulan), memakai baris peserta yang sama dengan rekap dan leger. Kelas = kelas saat ujian. */
export async function barisNilaiTahun(tahunAjaran: string): Promise<BarisNilaiTahun[]> {
  const keluarga = await keluargaTahunAjaran(tahunAjaran);
  const where = { id: { in: keluarga.flatMap((k) => k.sesi.map((s) => s.id)) } };
  const [sesi, peserta] = await Promise.all([
    prisma.sesiUjian.findMany({ where, select: { id: true, tipe: true, mulai: true, ditutupAt: true, paket: { select: { jenisUjian: true, mapel: { select: { nama: true } } } } } }),
    prisma.pesertaSesi.findMany({
      where: { sesi: where },
      select: { siswaId: true, sesiId: true, jamMasuk: true, nilai: { select: { nilaiAkhir: true } }, kelas: { select: { nama: true } }, siswa: { select: { id: true, nis: true, nisn: true, nama: true } } },
      orderBy: [{ sesi: { mulai: 'asc' } }, { id: 'asc' }],
    }),
  ]);
  const sesiPerId = new Map(sesi.map((s) => [s.id, s]));
  const tipeSesi = new Map<number, string>(sesi.map((s) => [s.id, s.tipe]));
  const pesertaPerSesi = new Map<number, typeof peserta>(sesi.map((s) => [s.id, []]));
  for (const p of peserta) pesertaPerSesi.get(p.sesiId)?.push(p);

  return keluarga.flatMap((k) => {
    const urutan = [...k.sesi].sort((a, b) => a.mulai.getTime() - b.mulai.getTime() || a.id - b.id);
    const anggota = urutan.flatMap((s) => pesertaPerSesi.get(s.id) ?? []);
    const siswa = [...new Map(anggota.map((p) => [p.siswaId, p.siswa])).values()];
    return pilihPesertaPerSiswa(siswa, anggota, tipeSesi)
      .flatMap(({ siswa: s, peserta: p }): BarisNilaiTahun[] => {
        const asal = sesiPerId.get(p.sesiId);
        if (!asal) return [];
        const nilaiAkhir = p.nilai?.nilaiAkhir ?? null;
        return [
          {
            nisn: s.nisn ?? '',
            nis: s.nis,
            nama: s.nama,
            kelas: p.kelas.nama,
            mapel: asal.paket.mapel.nama,
            jenis: LABEL_JENIS_UJIAN[asal.paket.jenisUjian] ?? asal.paket.jenisUjian,
            semester: LABEL_SEMESTER[k.periode.semester],
            tanggal: tanggalPendek(asal.mulai),
            nilaiAkhir,
            // Sesi yang belum ditutup belum menentukan ketidakhadiran.
            keterangan: nilaiAkhir !== null ? '' : !p.jamMasuk && asal.ditutupAt ? 'Tidak hadir' : 'Belum dinilai',
          },
        ];
      })
      .sort((a, b) => a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.nama.localeCompare(b.nama, 'id'));
  });
}

export async function buatExcelNilaiTahun(tahunAjaran: string) {
  const baris = await barisNilaiTahun(tahunAjaran);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Ujian SMAS Bina Taruna';
  wb.created = new Date();
  const ws = wb.addWorksheet('Nilai');
  // NISN dan NIS bertipe teks supaya nol di depan tidak hilang.
  ws.columns = KOLOM.map(([header, width], i) => ({ header, width, style: i < 2 ? { numFmt: '@' } : {} }));
  gayaKepala(ws.getRow(1));
  for (const b of baris) ws.addRow([b.nisn, b.nis, b.nama, b.kelas, b.mapel, b.jenis, b.semester, b.tanggal, b.nilaiAkhir, b.keterangan]);
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, baris.length + 1), column: KOLOM.length } };
  return { nama: `Nilai_${tahunAjaran.replace('/', '-')}.xlsx`, buffer: await wb.xlsx.writeBuffer() };
}
