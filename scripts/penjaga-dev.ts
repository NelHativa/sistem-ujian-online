/**
 * Penjaga untuk skrip khusus pengembangan (dev:reset dan seed:dev). Skrip itu menghapus seluruh data,
 * jadi menolak berjalan di produksi atau ke database yang bukan milik lokal.
 * Argumen --paksa melewati penjagaan ini, dan hanya dipakai bila memang disengaja.
 */

const HOST_LOKAL = ['localhost', '127.0.0.1', 'db'];

function tolak(pesan: string): never {
  console.error(`Ditolak: ${pesan}`);
  console.error('Skrip ini khusus pengembangan dan menghapus seluruh data. Untuk memaksa, tambahkan argumen --paksa.');
  process.exit(1);
}

function hostDatabase(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

export function pastikanDataPengembangan(): void {
  if (process.argv.includes('--paksa')) return;
  if (process.env.NODE_ENV === 'production') tolak('NODE_ENV=production.');

  const url = process.env.DATABASE_URL;
  if (!url) tolak('DATABASE_URL belum diisi.');

  const host = hostDatabase(url);
  if (host === null) tolak('DATABASE_URL tidak valid.');
  if (!HOST_LOKAL.includes(host)) tolak(`host database "${host}" bukan localhost, 127.0.0.1, atau db.`);
}
