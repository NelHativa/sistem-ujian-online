import logoSekolah from '@/assets/logo-sekolah.png';

/**
 * Logo YASPEND Bina Taruna Jaya Medan (`src/assets/logo-sekolah.png`, PNG berlatar transparan), dipakai di header,
 * halaman login, dan lembar cetak. Perisainya lebih tinggi daripada lebarnya; `object-contain` menjaganya pas di kotak persegi.
 * Logo ini juga sasaran ketukan login admin di halaman utama (Saran #1): `draggable={false}` mencegah klik cepat berubah
 * menjadi seret gambar, dan `-webkit-touch-callout: none` mencegah menu simpan gambar saat ditekan lama di HP.
 */
export function Lambang({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <img
      src={logoSekolah.src}
      alt=""
      draggable={false}
      className={`${className} select-none object-contain`}
      style={{ WebkitTouchCallout: 'none' }}
    />
  );
}

export function Merek({ subjudul, terang = false }: { subjudul?: string; terang?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Lambang />
      <div className="leading-tight">
        <div className={`font-heading text-[15px] font-bold ${terang ? 'text-white' : 'text-slate-900'}`}>Ujian SMAS Bina Taruna</div>
        {subjudul && <div className={`text-xs ${terang ? 'text-emas' : 'text-slate-500'}`}>{subjudul}</div>}
      </div>
    </div>
  );
}
