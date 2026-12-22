'use client';

import { ChevronDown } from 'lucide-react';
import { useId, useLayoutEffect, useState } from 'react';

const SETAHUN_DETIK = 365 * 24 * 60 * 60;

/** Pilihan terakhir di perangkat ini, atau null bila belum pernah memilih. */
function bacaPilihan(kunci: string) {
  const isi = document.cookie.split('; ').find((c) => c.startsWith(`${kunci}=`));
  return isi ? isi.slice(kunci.length + 1) !== 'tutup' : null;
}

/**
 * Kartu halaman guru yang isinya bisa disembunyikan. Pilihan terakhir disimpan di cookie `kunci`, dan halaman membacanya untuk
 * mengisi `terbukaAwal`, sehingga kartu langsung tampil dalam keadaan yang benar.
 */
export function BagianLipat({
  kunci,
  terbukaAwal,
  judul,
  jumlah,
  children,
}: {
  kunci: string;
  terbukaAwal: boolean;
  judul: React.ReactNode;
  jumlah: number;
  children: React.ReactNode;
}) {
  const [terbuka, setTerbuka] = useState(terbukaAwal);
  const idIsi = useId();
  // Tombol Kembali di browser memakai halaman yang tersimpan sebelum pilihan diubah, jadi cookie dibaca lagi sebelum layar dilukis.
  useLayoutEffect(() => setTerbuka(bacaPilihan(kunci) ?? terbukaAwal), [kunci, terbukaAwal]);

  function ubah() {
    document.cookie = `${kunci}=${terbuka ? 'tutup' : 'buka'}; path=/guru; max-age=${SETAHUN_DETIK}; samesite=lax`;
    setTerbuka(!terbuka);
  }

  return (
    <section className="kartu mt-4 overflow-hidden">
      <h2 className={`text-base font-bold ${terbuka ? 'border-b border-slate-100' : ''}`}>
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-2xl p-4 text-left hover:bg-slate-50 focus-visible:[outline-offset:-2px]"
          aria-expanded={terbuka}
          aria-controls={idIsi}
          onClick={ubah}
        >
          {judul}
          <span className="lencana angka bg-navy-light text-navy">{jumlah}</span>
          <span className="ml-auto flex items-center gap-1 font-sans text-sm font-medium text-slate-600">
            <span className="hidden sm:inline">{terbuka ? 'Sembunyikan' : 'Tampilkan'}</span>
            <ChevronDown className={`h-4 w-4 transition-transform ${terbuka ? 'rotate-180' : ''}`} />
          </span>
        </button>
      </h2>
      <div id={idIsi} hidden={!terbuka}>
        {children}
      </div>
    </section>
  );
}
