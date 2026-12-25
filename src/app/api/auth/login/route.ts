import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { BERANDA_PERAN, GANTI_PASSWORD_PERAN, NAMA_COOKIE, Peran, idSesiBaru, opsiCookieSesi, sesiMasihAktif } from '@/lib/auth';
import { BATAS_AKUN, BATAS_IP, BatasLogin, kunciAkun, kunciIp, statusBatas } from '@/lib/batasLogin';
import { periksaCaptcha } from '@/lib/captcha';
import { prisma } from '@/lib/db';
import { catatLog, konteksDari } from '@/lib/log';
import { ringkasPerangkat } from '@/lib/perangkat';
import { UMUR_PERCOBAAN_LOGIN_MS } from '@/lib/retensi';
import { MENIT_MS, menitTunggu } from '@/lib/satuanWaktu';
import { cariAdminUntukLogin, idMasukAman } from '@/lib/usernameAdmin';

/** Hash tiruan untuk akun yang tidak ada. bcrypt tetap dijalankan, supaya waktu respons tidak membocorkan ada tidaknya akun. */
const HASH_TIRUAN = bcrypt.hashSync('tidak-dipakai-untuk-masuk', 10);

type AkunLogin = { peran: Peran; id: number; hash: string; aktif: boolean; harusGantiPassword: boolean };
type BatasAktif = { jenis: 'akun' | 'ip'; kunci: string; batas: BatasLogin };
type BatasTerkunci = { jenis: 'akun' | 'ip'; sisaDetik: number };

/**
 * Semua akun dengan ID ini. Form bersama (Saran #13) mencari siswa dan guru sekaligus. NIS siswa bisa kebetulan sama dengan nomor induk
 * guru, jadi hasilnya bisa lebih dari satu dan password yang menentukan. Akun admin hanya dicari dari form admin.
 */
async function cariAkun(formAdmin: boolean, idMasuk: string): Promise<AkunLogin[]> {
  if (formAdmin) {
    // Username admin tanpa membedakan huruf besar/kecil, sebagai kesamaan (bukan pola). Lihat src/lib/usernameAdmin.ts.
    const a = await cariAdminUntukLogin(idMasuk);
    return a ? [{ peran: 'ADMIN', id: a.id, hash: a.passwordHash, aktif: a.aktif, harusGantiPassword: a.harusGantiPassword }] : [];
  }
  const [siswa, guru] = await Promise.all([
    prisma.siswa.findMany({ where: { OR: [{ nisn: idMasuk }, { nis: idMasuk }] }, orderBy: { id: 'asc' } }),
    prisma.guru.findUnique({ where: { nomorInduk: idMasuk } }),
  ]);
  const calon: AkunLogin[] = siswa.map((s) => ({ peran: 'SISWA', id: s.id, hash: s.passwordHash, aktif: s.status === 'AKTIF', harusGantiPassword: s.harusGantiPassword }));
  if (guru) calon.push({ peran: 'GURU', id: guru.id, hash: guru.passwordHash, aktif: guru.aktif, harusGantiPassword: guru.harusGantiPassword });
  return calon;
}

/** Calon yang password-nya cocok, atau null. Tanpa calon, password tetap dibandingkan sekali dengan hash tiruan. */
async function akunCocok(calon: AkunLogin[], password: string): Promise<AkunLogin | null> {
  if (!calon.length) await bcrypt.compare(password, HASH_TIRUAN);
  for (const a of calon) if (await bcrypt.compare(password, a.hash)) return a;
  return null;
}

/** Batas yang sedang terlampaui dengan tunggu terlama. Null bila percobaan boleh lanjut. */
async function batasTerlampaui(batasAktif: BatasAktif[], sekarang: Date): Promise<BatasTerkunci | null> {
  const jendelaMaksMenit = Math.max(BATAS_AKUN.jendelaMenit, BATAS_IP.jendelaMenit);
  const riwayat = await prisma.percobaanLogin.findMany({
    where: { kunci: { in: batasAktif.map((b) => b.kunci) }, waktu: { gte: new Date(sekarang.getTime() - jendelaMaksMenit * MENIT_MS) } },
    select: { kunci: true, berhasil: true, waktu: true },
  });
  const terkunci = batasAktif
    .map((b) => ({ jenis: b.jenis, ...statusBatas(riwayat.filter((r) => r.kunci === b.kunci), sekarang, b.batas) }))
    .filter((s) => s.terkunci)
    .sort((x, y) => y.sisaDetik - x.sisaDetik);
  return terkunci[0] ?? null;
}

export async function POST(req: Request) {
  const ctx = konteksDari(req);
  const body = await req.json().catch(() => ({}));
  // Hanya form admin yang mengirim `peran`. Selain itu form bersama, termasuk halaman lama yang masih mengirim SISWA atau GURU.
  const formAdmin = body.peran === 'ADMIN';
  // Id yang mengandung NUL atau sangat panjang tidak mungkin akun: tetap melewati captcha, batas percobaan, dan bcrypt tiruan sebagai akun tak dikenal.
  const idMentah = String(body.id ?? '').trim();
  const idMasuk = idMasukAman(idMentah);
  const password = String(body.password ?? '');
  /** Di form bersama perannya baru diketahui setelah akunnya ditemukan. */
  const peranLog = (calon: AkunLogin[]) => (formAdmin ? 'ADMIN' : calon.map((a) => a.peran).join('/') || null);

  const gagal = async (pesan: string, alasan: string, calon: AkunLogin[] = []) => {
    await catatLog({ kode: 'LOGIN_GAGAL', aktorTipe: 'ANONIM', data: { peran: peranLog(calon), id: idMasuk, alasan }, ctx });
    return NextResponse.json({ pesan }, { status: 401 });
  };

  if (!(await periksaCaptcha(body.captchaId, body.captcha))) return gagal('Captcha salah. Silakan coba lagi.', 'captcha');

  // Batas percobaan dicek setelah captcha dan sebelum password. Akun yang ditemukan dikunci dengan id akun (NISN dan NIS berbagi hitungan),
  // akun yang tidak ditemukan dengan id yang diketik. Kunci IP hanya bila alamat klien terbaca. Captcha salah tidak dicatat.
  // ID yang dimiliki lebih dari satu akun dihitung di semuanya, karena sistem tidak tahu akun mana yang dituju.
  const sekarang = new Date();
  const calon = await cariAkun(formAdmin, idMasuk);
  const kunciCalon = calon.length ? calon.map((a) => kunciAkun(a.peran, idMasuk, a.id)) : [kunciAkun(formAdmin ? 'ADMIN' : 'SISWA', idMasuk, null)];
  const kunciIpLogin = kunciIp(ctx.ip);
  const kunciDipakai = kunciIpLogin ? [...kunciCalon, kunciIpLogin] : kunciCalon;
  const batasAktif: BatasAktif[] = kunciCalon.map((kunci) => ({ jenis: 'akun', kunci, batas: BATAS_AKUN }));
  if (kunciIpLogin) batasAktif.push({ jenis: 'ip', kunci: kunciIpLogin, batas: BATAS_IP });

  const terkunci = await batasTerlampaui(batasAktif, sekarang);
  if (terkunci) {
    await catatLog({ kode: 'LOGIN_DIBATASI', aktorTipe: 'ANONIM', data: { peran: peranLog(calon), id: idMasuk, jenis: terkunci.jenis }, ctx });
    return NextResponse.json({ pesan: `Terlalu banyak percobaan login. Coba lagi dalam ${menitTunggu(terkunci.sisaDetik)} menit.` }, { status: 429 });
  }
  await prisma.percobaanLogin.deleteMany({
    where: { kunci: { in: kunciDipakai }, waktu: { lt: new Date(sekarang.getTime() - UMUR_PERCOBAAN_LOGIN_MS) } },
  });

  const akun = await akunCocok(calon, password);
  if (!akun) {
    await prisma.percobaanLogin.createMany({ data: kunciDipakai.map((kunci) => ({ kunci, berhasil: false })) });
    return gagal('ID atau password salah.', 'kredensial', calon);
  }
  const { peran } = akun;
  if (!akun.aktif) {
    await catatLog({ kode: 'LOGIN_DITOLAK_NONAKTIF', aktorTipe: peran, aktorId: akun.id, data: { id: idMasuk }, ctx });
    return NextResponse.json({ pesan: 'Akun tidak aktif. Hubungi admin sekolah.' }, { status: 403 });
  }
  await prisma.percobaanLogin.create({ data: { kunci: kunciAkun(peran, idMasuk, akun.id), berhasil: true } });

  const tujuan = akun.harusGantiPassword ? GANTI_PASSWORD_PERAN[peran] : BERANDA_PERAN[peran];
  const jar = await cookies();
  const cookieLama = jar.get(NAMA_COOKIE[peran])?.value;
  const aktif = (await prisma.sesiLogin.findMany({ where: { akunTipe: peran, akunId: akun.id, aktif: true } })).filter(sesiMasihAktif);

  if (peran === 'SISWA') {
    // AUTH-06: satu sesi aktif per akun siswa.
    const lain = aktif.filter((s) => s.id !== cookieLama);
    if (lain.length > 0) {
      await catatLog({
        kode: 'LOGIN_DITOLAK_SESI_AKTIF',
        aktorTipe: 'SISWA',
        aktorId: akun.id,
        data: { id: idMasuk, perangkatAktif: lain[0].perangkat },
        ctx,
      });
      return NextResponse.json({ pesan: 'Akun sedang aktif di perangkat lain. Hubungi pengawas atau admin.' }, { status: 409 });
    }
    if (aktif.some((s) => s.id === cookieLama)) {
      return NextResponse.json({ ok: true, tujuan });
    }
  } else {
    // Guru/admin: login terbaru menggantikan sesi sebelumnya.
    await prisma.sesiLogin.updateMany({ where: { akunTipe: peran, akunId: akun.id, aktif: true }, data: { aktif: false } });
  }

  const id = idSesiBaru();
  await prisma.sesiLogin.create({
    data: { id, akunTipe: peran, akunId: akun.id, ip: ctx.ip, perangkat: ringkasPerangkat(ctx.ua) },
  });
  await catatLog({ kode: 'LOGIN_BERHASIL', aktorTipe: peran, aktorId: akun.id, data: { id: idMasuk }, ctx });

  jar.set(NAMA_COOKIE[peran], id, opsiCookieSesi(peran));
  return NextResponse.json({ ok: true, tujuan });
}
