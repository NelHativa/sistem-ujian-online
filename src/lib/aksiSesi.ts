// Tindakan sesi yang boleh dilakukan admin maupun guru pengawas (P3-36): satu implementasi, cakupannya diperiksa pemanggil
// (aksesSesiAdmin() atau aksesSesiPengawas()) sebelum fungsi ini dipanggil.
import { prisma } from './db';
import { GalatApi } from './galatApi';
import { idSah } from './idParam';
import { catatLog, type ArgumenLog } from './log';
import { getPengaturan } from './settings';
import { bacaDurasiUnggah, durasiUnggahEfektif } from './unggahFoto';

/** Pelaku tindakan: `aktor` untuk kolom log, `nama` dicatat di data log sebagai `admin` atau `pengawas`, sama seperti log lama. */
export type PelakuSesi = { aktor: Pick<ArgumenLog, 'aktorTipe' | 'aktorId' | 'ctx'>; nama: { admin: string } | { pengawas: string } };

/** Mengakhiri sesi login siswa (mis. pindah perangkat). Jawaban yang tersimpan tetap ada. */
export async function resetLoginPeserta(sesiId: number, pesertaIdInput: unknown, pelaku: PelakuSesi): Promise<string> {
  const pesertaId = Number(pesertaIdInput);
  const p = idSah(pesertaId) ? await prisma.pesertaSesi.findFirst({ where: { id: pesertaId, sesiId }, include: { siswa: true } }) : null;
  if (!p) throw new GalatApi(404, 'Peserta tidak ditemukan.');
  await prisma.sesiLogin.updateMany({ where: { akunTipe: 'SISWA', akunId: p.siswaId, aktif: true }, data: { aktif: false } });
  await catatLog({ ...pelaku.aktor, sesiId, kode: 'RESET_LOGIN', pesertaId: p.id, data: { ...pelaku.nama, siswa: p.siswa.nama } });
  return `Login ${p.siswa.nama} direset. Siswa dapat login di perangkat lain dan melanjutkan jawabannya.`;
}

/** Jo #2: durasi jendela unggah foto hitungan per sesi; null = kembali ke default global. */
export async function aturDurasiUnggah(sesi: { id: number; durasiUnggahMenit: number | null }, menit: unknown, pelaku: PelakuSesi): Promise<string> {
  const d = bacaDurasiUnggah(menit);
  if (!d.valid) throw new GalatApi(400, 'Durasi unggah harus bilangan bulat 1–120 menit.');
  await prisma.sesiUjian.update({ where: { id: sesi.id }, data: { durasiUnggahMenit: d.menit } });
  const efektif = durasiUnggahEfektif(d.menit, (await getPengaturan()).durasiUnggahFotoMenit);
  await catatLog({ ...pelaku.aktor, sesiId: sesi.id, kode: 'ATUR_DURASI_UNGGAH', data: { ...pelaku.nama, lama: sesi.durasiUnggahMenit, baru: d.menit, menitEfektif: efektif.menit } });
  return efektif.bawaan
    ? `Durasi unggah foto hitungan kembali ke default (${efektif.menit} menit setelah jam selesai).`
    : `Durasi unggah foto hitungan diatur ${efektif.menit} menit setelah jam selesai.`;
}
