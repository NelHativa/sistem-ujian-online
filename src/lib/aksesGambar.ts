// Hak akses gambar soal (/api/gambar/[nama]). Tanpa hak, route menjawab 404 agar keberadaan file tidak terbongkar.
import { adminLogin, guruLogin, siswaLogin } from './auth';
import { prisma } from './db';

/** Awalan nama file unggahan guru: `g<idGuru>-...`, supaya gambar yang belum tersimpan di soal tetap bisa dilihat pengunggahnya. */
export function awalanPengunggah(guruId: number) {
  return `g${guruId}-`;
}

/** Paket yang memakai gambar ini. `Soal.gambar` berupa array Json nama file; `array_contains` hanya cocok dengan nama yang persis sama. */
async function paketPemakai(nama: string) {
  const soal = await prisma.soal.findMany({ where: { gambar: { array_contains: [nama] } }, select: { paketId: true } });
  return [...new Set(soal.map((s) => s.paketId))];
}

/**
 * Gambar soal hanya boleh dibuka oleh:
 * 1. guru pemilik paket, atau guru yang mengajar mapel itu di kelas peserta sesinya (koreksi), atau guru yang baru mengunggahnya;
 * 2. admin yang grupnya memakai paket itu dalam sesi (Admin Utama: semua);
 * 3. siswa yang sedang mengerjakan sesi yang memakai paket itu (token sah di sesi login ini, sudah mulai, belum kumpul).
 */
export async function bolehLihatGambar(nama: string) {
  const [guruMasuk, adminMasuk] = await Promise.all([guruLogin(), adminLogin()]);
  // P3-03: identitas staf yang masih wajib ganti password diabaikan (dianggap tidak login), sama seperti route API staf lain. Identitas lain
  // di browser yang sama, mis. siswa yang sedang ujian, tetap dinilai sendiri.
  const g = guruMasuk?.guru.harusGantiPassword ? null : guruMasuk;
  const a = adminMasuk?.admin.harusGantiPassword ? null : adminMasuk;
  const paketIds = await paketPemakai(nama);

  if (g) {
    if (nama.startsWith(awalanPengunggah(g.guru.id))) return true;
    if (paketIds.length) {
      const milik = await prisma.paketSoal.count({ where: { id: { in: paketIds }, guruId: g.guru.id } });
      if (milik > 0) return true;
      const ajar = g.guru.penugasan.map((t) => ({ paket: { mapelId: t.mapelId }, kelas: { some: { kelasId: t.kelasId } } }));
      if (ajar.length && (await prisma.sesiUjian.count({ where: { paketId: { in: paketIds }, OR: ajar } })) > 0) return true;
    }
  }

  if (!paketIds.length) return false;

  if (a) {
    if (a.admin.peran === 'UTAMA') return true;
    const n = await prisma.sesiUjian.count({ where: { paketId: { in: paketIds }, kelas: { some: { kelas: { grupId: { in: a.grupIds } } } } } });
    if (n > 0) return true;
  }

  const s = await siswaLogin();
  if (s) {
    const n = await prisma.pesertaSesi.count({
      where: {
        siswaId: s.siswa.id,
        tokenLoginId: s.sesiLogin.id,
        jamMasuk: { not: null },
        jamKumpul: null,
        sesi: { paketId: { in: paketIds }, ditutupAt: null },
      },
    });
    if (n > 0) return true;
  }

  return false;
}
