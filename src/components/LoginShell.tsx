import { Lambang } from './Logo';

/**
 * Bingkai halaman login dan ganti password. `judulLogin` (judul besar di panel kiri) diatur Admin Utama di menu Pengaturan.
 * `onKetukLogo` hanya diisi halaman login (Saran #1). Logonya sengaja bukan tombol: tidak tampak bisa diketuk, tidak bisa difokus,
 * dan tidak memberi umpan balik.
 */
export function LoginShell({
  judulLogin,
  tahun,
  onKetukLogo,
  children,
}: {
  judulLogin: string;
  tahun: string;
  onKetukLogo?: () => void;
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-gradient-to-b from-navy to-navy-dark p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <span onClick={onKetukLogo} className="shrink-0 select-none [touch-action:manipulation]">
            <Lambang className="h-12 w-12" />
          </span>
          <div>
            <div className="font-heading text-lg font-bold">Ujian Online Siswa</div>
            <div className="text-sm text-emas">Yayasan Pendidikan Bina Taruna Jaya Medan</div>
          </div>
        </div>
        <div className="max-w-md">
          <p className="mb-3 font-heading text-sm font-semibold uppercase tracking-widest text-emas">Selamat Datang,</p>
          <h1 className="break-words font-heading text-4xl font-bold leading-tight">{judulLogin}</h1>
        </div>
        <p className="text-xs text-blue-200">Sistem Ujian Online · SMAS Bina Taruna · {tahun}</p>
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[40px] border-emas/10" />
      </section>
      <section className="flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm" data-masuk>
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span onClick={onKetukLogo} className="shrink-0 select-none [touch-action:manipulation]">
              <Lambang className="h-11 w-11" />
            </span>
            <div>
              <div className="font-heading font-bold">Ujian Online Siswa</div>
              <div className="text-xs text-slate-500">Yayasan Pendidikan Bina Taruna Jaya Medan</div>
            </div>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
