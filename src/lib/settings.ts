import { prisma } from './db';
import { JUDUL_LOGIN_BAWAAN } from './judulLogin';

export type Pengaturan = {
  namaSekolah: string;
  tahunAjaran: string;
  semester: string;
  /** WAKTU-05: toleransi edit global. Toleransi kumpul & masuk awal diatur per sesi. */
  toleransiEditMenit: number;
  batasTerlambatDefault: number;
  /** Fitur ganti password oleh siswa/guru/admin dan reset password oleh admin. */
  gantiPasswordAktif: boolean;
  /** Bunyi sirine di HP siswa pada pelanggaran ke-3 dst. Default mati: hukuman utamanya kunci layar (Jo #4/#7). */
  suaraSirine: boolean;
  /** Default durasi jendela unggah foto hitungan setelah jam selesai sesi, dalam menit (Jo #2). Bisa ditimpa per sesi. */
  durasiUnggahFotoMenit: number;
  /** Judul besar di panel kiri halaman login. */
  judulLogin: string;
};

const DEFAULTS: Pengaturan = {
  namaSekolah: 'SMAS Bina Taruna',
  tahunAjaran: '2026/2027',
  semester: 'Ganjil',
  toleransiEditMenit: 1,
  batasTerlambatDefault: 10,
  gantiPasswordAktif: false,
  suaraSirine: false,
  durasiUnggahFotoMenit: 15,
  judulLogin: JUDUL_LOGIN_BAWAAN,
};

export async function getPengaturan(): Promise<Pengaturan> {
  const rows = await prisma.pengaturan.findMany();
  const map = Object.fromEntries(rows.map((r) => [r.kunci, r.nilai]));
  return {
    namaSekolah: map.namaSekolah ?? DEFAULTS.namaSekolah,
    tahunAjaran: map.tahunAjaran ?? DEFAULTS.tahunAjaran,
    semester: map.semester ?? DEFAULTS.semester,
    toleransiEditMenit: Number(map.toleransiEditMenit ?? DEFAULTS.toleransiEditMenit),
    batasTerlambatDefault: Number(map.batasTerlambatDefault ?? DEFAULTS.batasTerlambatDefault),
    gantiPasswordAktif: map.gantiPasswordAktif != null ? map.gantiPasswordAktif === '1' : DEFAULTS.gantiPasswordAktif,
    suaraSirine: map.suaraSirine != null ? map.suaraSirine === '1' : DEFAULTS.suaraSirine,
    durasiUnggahFotoMenit: Number(map.durasiUnggahFotoMenit ?? DEFAULTS.durasiUnggahFotoMenit),
    judulLogin: map.judulLogin ?? DEFAULTS.judulLogin,
  };
}

export async function setPengaturan(kunci: keyof Pengaturan, nilai: string | number | boolean) {
  const teks = typeof nilai === 'boolean' ? (nilai ? '1' : '0') : String(nilai);
  await prisma.pengaturan.upsert({
    where: { kunci },
    create: { kunci, nilai: teks },
    update: { nilai: teks },
  });
}
