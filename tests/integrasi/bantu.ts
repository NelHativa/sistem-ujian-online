/**
 * Bantuan bersama untuk test integrasi alur siswa (Jo #10). Test memanggil route handler langsung ke PostgreSQL
 * dari `DATABASE_URL`, tanpa browser dan tanpa server Next.
 *
 * Aturan data (keputusan Jo): DB lokal berisi data uji coba tim yang tidak boleh rusak, jadi setiap file test membuat
 * semua datanya sendiri lewat `DataUji` (nama/NIS/username diberi akhiran acak per run), lalu `bersihkan()` hanya
 * menghapus baris yang dibuatnya sendiri berdasarkan id yang dicatat. Tidak ada `deleteMany({})` tanpa filter, dan
 * baris `Pengaturan` tidak pernah diubah.
 *
 * Modul ini sengaja tidak mengimpor `@/lib/auth` (yang mengimpor `next/headers`), karena `tiruanNextHeaders` dari
 * modul ini dipakai sebagai pengganti `next/headers` di setiap file test:
 *   vi.mock('next/headers', async () => (await import('./bantu')).tiruanNextHeaders);
 */
import bcrypt from 'bcryptjs';
import { randomBytes, randomInt } from 'node:crypto';
import type { PeranAdmin, Prisma, TipeAkun, TipeSoal } from '@prisma/client';
import { prisma } from '@/lib/db';

export { prisma };

export const MENIT = 60_000;

/**
 * Pita tahun untuk data Periode uji, satu pita per file test. File test berjalan paralel di DB yang sama dan Periode tidak boleh tumpang tindih,
 * jadi tiap file memakai pita yang tidak beririsan (pemakai boleh memakai sampai tahun dasar + 8). Tahun dasar diacak di dalam pita supaya sisa run
 * yang terhenti tidak menggagalkan run berikutnya. Tambahkan pita baru di sini untuk file test baru.
 */
const PITA_TAHUN_UJI = { periode: [2030, 2050], sesiAdmin: [2060, 2080], aksesAdmin: [2085, 2088], eksporNilai: [2110, 2115], purge: [2130, 2150] } as const;

export const tahunDasarUji = (berkas: keyof typeof PITA_TAHUN_UJI) => randomInt(PITA_TAHUN_UJI[berkas][0], PITA_TAHUN_UJI[berkas][1]);

/** Jam relatif terhadap jam nyata sekarang (bukan fake timer), karena dibandingkan dengan jam di DB dan penjadwal. */
export const menitDariSekarang = (menit: number) => new Date(Date.now() + menit * MENIT);

// ---------------------------------------------------------------------------------------------------------------
// Tiruan cookie `next/headers`: setiap "perangkat" punya toples cookie sendiri. Route dipanggil berurutan (tidak
// paralel), jadi cukup satu toples aktif yang diganti sebelum setiap panggilan.
// ---------------------------------------------------------------------------------------------------------------

type ArgSetCookie = [string, string, unknown?] | [{ name: string; value: string }];

export class Perangkat {
  readonly cookie = new Map<string, string>();

  constructor(cookieAwal: Record<string, string> = {}) {
    for (const [nama, nilai] of Object.entries(cookieAwal)) this.cookie.set(nama, nilai);
  }

  /** Menjalankan satu panggilan route dengan toples cookie perangkat ini. */
  async panggil<T>(fn: () => Promise<T>): Promise<T> {
    toplesAktif = this.cookie;
    try {
      return await fn();
    } finally {
      toplesAktif = new Map();
    }
  }
}

let toplesAktif = new Map<string, string>();

const toples = () => ({
  get: (nama: string) => (toplesAktif.has(nama) ? { name: nama, value: toplesAktif.get(nama)! } : undefined),
  has: (nama: string) => toplesAktif.has(nama),
  getAll: () => [...toplesAktif].map(([name, value]) => ({ name, value })),
  set: (...arg: ArgSetCookie) => {
    if (typeof arg[0] === 'string') toplesAktif.set(arg[0], arg[1] as string);
    else toplesAktif.set(arg[0].name, arg[0].value);
  },
  delete: (arg: string | { name: string }) => {
    toplesAktif.delete(typeof arg === 'string' ? arg : arg.name);
  },
});

export const tiruanNextHeaders = {
  cookies: async () => toples(),
  headers: async () => new Headers(),
};

// ---------------------------------------------------------------------------------------------------------------
// Permintaan ke route handler.
// ---------------------------------------------------------------------------------------------------------------

export const AGEN_UJI = 'vitest-integrasi';

export function permintaanJson(jalur: string, metode: string, body?: unknown) {
  return new Request(`http://uji${jalur}`, {
    method: metode,
    headers: { 'content-type': 'application/json', 'user-agent': AGEN_UJI },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function permintaanForm(jalur: string, form: FormData) {
  return new Request(`http://uji${jalur}`, { method: 'POST', headers: { 'user-agent': AGEN_UJI }, body: form });
}

export const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });

/** Isi JSON respons beserta statusnya. */
export async function bacaJson(r: Response) {
  const teks = await r.text();
  return { status: r.status, isi: teks ? JSON.parse(teks) : null, teks };
}

// ---------------------------------------------------------------------------------------------------------------
// Pembuat data uji dan pembersihnya.
// ---------------------------------------------------------------------------------------------------------------

export type SoalUji = {
  tipe: TipeSoal;
  teks?: string;
  hitungan?: boolean;
  pedoman?: string;
  /** Opsi beserta penanda kunci. ESAI tanpa opsi. */
  opsi?: { teks: string; benar?: boolean }[];
};

export type OpsiSesi = {
  paketId: number;
  mulai: Date;
  selesai: Date;
  masukAwalMenit?: number;
  toleransiKumpulMenit?: number;
  batasTerlambatMenit?: number;
  durasiUnggahMenit?: number | null;
  /** Diisi berarti sesi Susulan dari sesi ini. */
  sesiIndukId?: number;
  ditutupAt?: Date | null;
  token?: string;
};

/** Password siswa uji. bcrypt cost 4 agar cepat; `bcrypt.compare` tetap membaca cost dari hash. */
export const PASSWORD_SISWA = 'rahasia-uji-123';
const HASH_SISWA = bcrypt.hashSync(PASSWORD_SISWA, 4);
/** Password akun admin uji: acak per run, tidak pernah tertulis di repo. */
export const PASSWORD_ADMIN = randomBytes(12).toString('base64url');
const HASH_ADMIN = bcrypt.hashSync(PASSWORD_ADMIN, 4);

export class DataUji {
  /** Penanda unik per run dan per file, dipakai di semua kolom unik. */
  readonly akhiran: string;
  private nomor = 0;

  readonly grupIds: number[] = [];
  readonly kelasIds: number[] = [];
  readonly mapelIds: number[] = [];
  readonly guruIds: number[] = [];
  readonly paketIds: number[] = [];
  readonly siswaIds: number[] = [];
  readonly adminIds: number[] = [];
  readonly periodeIds: number[] = [];
  readonly sesiIds: number[] = [];
  readonly captchaIds: string[] = [];
  /** Id masuk (NIS/NISN) yang dipakai di route login, untuk membersihkan log LOGIN_GAGAL anonim. */
  readonly idMasuk = new Set<string>();

  constructor(label: string) {
    this.akhiran = `${label}-${randomBytes(4).toString('hex')}`;
  }

  private urut() {
    return ++this.nomor;
  }

  /** Grup, kelas, mapel, dan guru pembuat paket. */
  async buatSekolah() {
    const grup = await prisma.grupKelas.create({ data: { nama: `Grup Uji ${this.akhiran}` } });
    this.grupIds.push(grup.id);
    const kelas = await this.buatKelas(grup.id);
    const mapel = await prisma.mapel.create({ data: { nama: `Mapel Uji ${this.akhiran}` } });
    this.mapelIds.push(mapel.id);
    const guru = await this.buatGuru();
    return { grup, kelas, mapel, guru };
  }

  async buatKelas(grupId: number, data: Partial<Prisma.KelasUncheckedCreateInput> = {}) {
    const kelas = await prisma.kelas.create({
      data: { nama: `Kelas Uji ${this.akhiran} ${this.urut()}`, tingkat: 'XI', jurusan: 'IPA', nomor: 99, grupId, ...data },
    });
    this.kelasIds.push(kelas.id);
    return kelas;
  }

  /** Guru baru. `penugasan` menjadikannya guru pengampu mapel itu di kelas itu. */
  async buatGuru(penugasan: { mapelId: number; kelasId: number }[] = []) {
    const n = this.urut();
    const guru = await prisma.guru.create({
      data: {
        nomorInduk: `GURU-UJI-${this.akhiran}-${n}`,
        jenisNomor: 'INTERNAL',
        nama: `Guru Uji ${n}`,
        tglLahir: '19800101',
        passwordHash: HASH_SISWA,
        penugasan: { create: penugasan },
      },
    });
    this.guruIds.push(guru.id);
    return guru;
  }

  async buatAdmin(o: { peran: PeranAdmin; grupIds?: number[]; harusGantiPassword?: boolean }) {
    const n = this.urut();
    const admin = await prisma.admin.create({
      data: {
        username: `admin-uji-${this.akhiran}-${n}`,
        nama: `Admin Uji ${n}`,
        peran: o.peran,
        passwordHash: HASH_ADMIN,
        harusGantiPassword: o.harusGantiPassword ?? false,
        grup: { create: (o.grupIds ?? []).map((grupId) => ({ grupId })) },
      },
    });
    this.adminIds.push(admin.id);
    return admin;
  }

  /** Paket FINAL beserta soal dan opsinya. Mengembalikan paket dan soal (dengan opsi) sesuai urutan nomor. */
  async buatPaket(sekolah: { mapel: { id: number }; guru: { id: number } }, soal: SoalUji[], sakelar: { acakOpsi?: boolean; acakSoal?: boolean; fotoHitungan?: boolean } = {}) {
    const paket = await prisma.paketSoal.create({
      data: {
        judul: `Paket Uji ${this.akhiran}`,
        mapelId: sekolah.mapel.id,
        tingkat: 'XI',
        jenisUjian: 'PTS',
        guruId: sekolah.guru.id,
        status: 'FINAL',
        finalAt: new Date(),
        acakOpsi: sakelar.acakOpsi ?? true,
        acakSoal: sakelar.acakSoal ?? false,
        // Saran #3: sama seperti route guru, sakelar foto menyala bila paket punya soal hitungan.
        fotoHitungan: sakelar.fotoHitungan ?? soal.some((s) => s.hitungan),
      },
    });
    this.paketIds.push(paket.id);
    const dibuat = [];
    for (const [i, s] of soal.entries()) {
      dibuat.push(
        await prisma.soal.create({
          data: {
            paketId: paket.id,
            nomor: i + 1,
            tipe: s.tipe,
            teks: s.teks ?? `Soal ${i + 1} (${s.tipe})`,
            hitungan: s.hitungan ?? false,
            pedoman: s.pedoman ?? null,
            opsi: { create: (s.opsi ?? []).map((o, urutan) => ({ teks: o.teks, urutan, benar: !!o.benar })) },
          },
          include: { opsi: { orderBy: { urutan: 'asc' } } },
        }),
      );
    }
    return { paket, soal: dibuat };
  }

  async buatSiswa(kelasId: number) {
    const n = this.urut();
    const siswa = await prisma.siswa.create({
      data: {
        nis: `NIS-${this.akhiran}-${n}`,
        nisn: `NISN-${this.akhiran}-${n}`,
        nama: `Siswa Uji ${n}`,
        tglLahir: '20090101',
        jk: 'L',
        noUrut: n,
        kelasId,
        passwordHash: HASH_SISWA,
      },
    });
    this.siswaIds.push(siswa.id);
    return siswa;
  }

  /** Sesi ujian untuk satu kelas. Token acak 6 digit bila tidak diberikan. */
  async buatSesi(kelasId: number, o: OpsiSesi) {
    const sesi = await prisma.sesiUjian.create({
      data: {
        paketId: o.paketId,
        tipe: o.sesiIndukId ? 'SUSULAN' : 'REGULER',
        sesiIndukId: o.sesiIndukId ?? null,
        mulai: o.mulai,
        selesai: o.selesai,
        masukAwalMenit: o.masukAwalMenit ?? 3,
        toleransiKumpulMenit: o.toleransiKumpulMenit ?? 3,
        batasTerlambatMenit: o.batasTerlambatMenit ?? 10,
        durasiUnggahMenit: o.durasiUnggahMenit ?? null,
        ditutupAt: o.ditutupAt ?? null,
        token: o.token ?? String(randomInt(100_000, 1_000_000)),
        kelas: { create: { kelasId } },
      },
    });
    this.sesiIds.push(sesi.id);
    return sesi;
  }

  /** `kelasId` (kelas saat ujian, P3-05) diisi kelas siswa sekarang bila tidak diberikan, sama seperti pembuatan sesi Reguler. */
  async buatPeserta(sesiId: number, siswaId: number, data: Partial<Prisma.PesertaSesiUncheckedCreateInput> = {}) {
    const kelasId = data.kelasId ?? (await prisma.siswa.findUniqueOrThrow({ where: { id: siswaId } })).kelasId;
    return prisma.pesertaSesi.create({ data: { sesiId, siswaId, seed: randomInt(1, 1_000_000), ...data, kelasId } });
  }

  /** Sesi login langsung di tabel (tanpa route login), untuk test yang tidak menguji login. */
  async buatSesiLogin(akunId: number, akunTipe: TipeAkun = 'SISWA') {
    const id = randomBytes(24).toString('hex');
    await prisma.sesiLogin.create({ data: { id, akunTipe, akunId, perangkat: AGEN_UJI } });
    return id;
  }

  /** Perangkat yang sudah login sebagai siswa ini (cookie `sid_siswa` menunjuk ke SesiLogin baru). */
  async perangkatSiswa(siswaId: number) {
    return new Perangkat({ sid_siswa: await this.buatSesiLogin(siswaId) });
  }

  async perangkatGuru(guruId: number) {
    return new Perangkat({ sid_guru: await this.buatSesiLogin(guruId, 'GURU') });
  }

  async perangkatAdmin(adminId: number) {
    return new Perangkat({ sid_admin: await this.buatSesiLogin(adminId, 'ADMIN') });
  }

  /**
   * Captcha baru langsung di tabel `Captcha`, dengan jawaban yang dibaca ulang dari tabel itu. Sengaja tidak lewat
   * `buatCaptcha()`, karena fungsi itu juga menghapus captcha kedaluwarsa milik orang lain di DB bersama.
   */
  async captcha() {
    const id = `uji-${randomBytes(12).toString('hex')}`;
    const kode = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('');
    await prisma.captcha.create({ data: { id, jawaban: kode, expiresAt: menitDariSekarang(5) } });
    this.captchaIds.push(id);
    const { jawaban } = await prisma.captcha.findUniqueOrThrow({ where: { id } });
    return { captchaId: id, captcha: jawaban };
  }

  /** Menghapus semua baris milik data uji ini saja, dengan urutan yang menghormati foreign key. */
  async bersihkan() {
    const sesiIds = this.sesiIds;
    const siswaIds = this.siswaIds;
    const peserta = await prisma.pesertaSesi.findMany({
      where: { OR: [{ sesiId: { in: sesiIds } }, { siswaId: { in: siswaIds } }] },
      select: { id: true },
    });
    const pesertaIds = peserta.map((p) => p.id);
    const idMasuk = [...this.idMasuk];

    await prisma.logAktivitas.deleteMany({
      where: {
        OR: [
          { sesiId: { in: sesiIds } },
          { pesertaId: { in: pesertaIds } },
          { aktorTipe: 'SISWA', aktorId: { in: siswaIds.map(String) } },
          { aktorTipe: 'GURU', aktorId: { in: this.guruIds.map(String) } },
          { aktorTipe: 'ADMIN', aktorId: { in: this.adminIds.map(String) } },
          ...idMasuk.map((id) => ({ aktorTipe: 'ANONIM' as const, data: { path: ['id'], equals: id } })),
        ],
      },
    });
    await prisma.percobaanLogin.deleteMany({
      where: {
        kunci: {
          in: [
            ...siswaIds.map((id) => `akun:SISWA:#${id}`),
            ...this.guruIds.map((id) => `akun:GURU:#${id}`),
            // ID tak dikenal di form bersama (Saran #13) dihitung dengan kunci SISWA.
            ...idMasuk.map((id) => `akun:SISWA:${id.toLowerCase()}`),
          ],
        },
      },
    });
    await prisma.captcha.deleteMany({ where: { id: { in: this.captchaIds } } });
    await prisma.sesiLogin.deleteMany({
      where: {
        OR: [
          { akunTipe: 'SISWA', akunId: { in: siswaIds } },
          { akunTipe: 'GURU', akunId: { in: this.guruIds } },
          { akunTipe: 'ADMIN', akunId: { in: this.adminIds } },
        ],
      },
    });
    // SesiUjian menghapus SesiKelas, PesertaSesi, Jawaban, Nilai, dan LampiranHitungan lewat cascade.
    await prisma.sesiUjian.deleteMany({ where: { id: { in: sesiIds } } });
    await prisma.siswa.deleteMany({ where: { id: { in: siswaIds } } });
    // PaketSoal menghapus Soal dan Opsi lewat cascade.
    await prisma.paketSoal.deleteMany({ where: { id: { in: this.paketIds } } });
    await prisma.penugasan.deleteMany({ where: { OR: [{ guruId: { in: this.guruIds } }, { kelasId: { in: this.kelasIds } }] } });
    await prisma.adminGrup.deleteMany({ where: { adminId: { in: this.adminIds } } });
    await prisma.admin.deleteMany({ where: { id: { in: this.adminIds } } });
    await prisma.kelas.deleteMany({ where: { id: { in: this.kelasIds } } });
    await prisma.guru.deleteMany({ where: { id: { in: this.guruIds } } });
    await prisma.mapel.deleteMany({ where: { id: { in: this.mapelIds } } });
    await prisma.periode.deleteMany({ where: { id: { in: this.periodeIds } } });
    await prisma.grupKelas.deleteMany({ where: { id: { in: this.grupIds } } });
  }
}

/** Paket campuran untuk alur normal: PG, PGK, BS, ESAI, dan satu soal hitungan. Pedoman berisi penanda rahasia. */
export const PENANDA_RAHASIA = 'PEDOMAN-RAHASIA-KUNCI';

export const SOAL_CAMPURAN: SoalUji[] = [
  { tipe: 'PG', opsi: [{ teks: 'A' }, { teks: 'B', benar: true }, { teks: 'C' }, { teks: 'D' }] },
  { tipe: 'PGK', opsi: [{ teks: 'P', benar: true }, { teks: 'Q' }, { teks: 'R', benar: true }, { teks: 'S' }] },
  { tipe: 'BS', opsi: [{ teks: 'Benar', benar: true }, { teks: 'Salah' }] },
  { tipe: 'ESAI', pedoman: `${PENANDA_RAHASIA} jawab dengan lengkap` },
  { tipe: 'PG', hitungan: true, opsi: [{ teks: '10' }, { teks: '20', benar: true }, { teks: '30' }] },
];

/** PNG 1×1 piksel yang sah (signature PNG + IHDR + IDAT + IEND). */
export const PNG_KECIL: Uint8Array<ArrayBuffer> = new Uint8Array(
  Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'),
);
