import { prisma } from './db';
import { JUDUL_LOGIN_BAWAAN } from './judulLogin';

export type Pengaturan = {
  namaSekolah: string;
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

/** Satu-satunya sumber nilai bawaan Pengaturan (P3-22); juga dipakai scripts/setup-produksi.ts dan prisma/seed.ts. */
export const DEFAULTS: Pengaturan = {
  namaSekolah: 'SMAS Bina Taruna',
  toleransiEditMenit: 1,
  batasTerlambatDefault: 10,
  gantiPasswordAktif: false,
  suaraSirine: false,
  durasiUnggahFotoMenit: 15,
  judulLogin: JUDUL_LOGIN_BAWAAN,
};

/** P3-43: Pengaturan dibaca hampir di setiap permintaan ujian, padahal jarang berubah. */
const UMUR_CACHE_MS = 15_000;
let cache: { sampai: number; janji: Promise<Pengaturan> } | null = null;

/**
 * Pengaturan dari cache memori proses (maks. 15 detik). Proses ini sendiri langsung melihat perubahan karena setPengaturan() mengosongkan cache;
 * proses lain (mis. penjadwal terpisah) tertinggal paling lama 15 detik. Pemuatan yang gagal tidak disimpan.
 */
export function getPengaturan(): Promise<Pengaturan> {
  const now = Date.now();
  if (cache && now < cache.sampai) return cache.janji;
  const entri = { sampai: now + UMUR_CACHE_MS, janji: muatPengaturan() };
  cache = entri;
  entri.janji.catch(() => {
    if (cache === entri) cache = null;
  });
  return entri.janji;
}

async function muatPengaturan(): Promise<Pengaturan> {
  const rows = await prisma.pengaturan.findMany();
  const map = Object.fromEntries(rows.map((r) => [r.kunci, r.nilai]));
  return {
    namaSekolah: map.namaSekolah ?? DEFAULTS.namaSekolah,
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
  // Sesudah tersimpan: pembacaan yang dimulai sebelum upsert selesai mungkin membawa nilai lama, jadi tidak boleh tertinggal di cache.
  cache = null;
}
