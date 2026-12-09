// PENJADWAL_TERPISAH=1 (produksi): penjadwal berjalan sebagai proses sendiri lewat `npm run penjadwal`.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.PENJADWAL_TERPISAH !== '1') {
    const { mulaiPenjadwal } = await import('./lib/penutupan');
    mulaiPenjadwal();
  }
}
