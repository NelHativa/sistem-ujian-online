import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ['exceljs', '@prisma/client', 'bcryptjs'],
  // Mengizinkan akses dev dari HP/laptop lain di jaringan lokal yang sama.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.16.*.*', '*.local'],
  // Alamat login lama (Saran #13): sejak satu halaman login, bookmark ke /siswa dan /guru diarahkan ke halaman utama.
  async redirects() {
    return [
      { source: '/siswa', destination: '/', permanent: false },
      { source: '/guru', destination: '/', permanent: false },
    ];
  },
  // Lapisan kedua di bawah header Caddy (deploy/Caddyfile).
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        ],
      },
      {
        // Hanya halaman. Route /api tidak kena: /api/gambar dan /api/lampiran punya CSP sendiri.
        // script-src dan style-src sengaja tidak dibatasi, karena Next.js memakai skrip inline.
        source: '/((?!api/).*)',
        headers: [{ key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" }],
      },
    ];
  },
};

export default nextConfig;
