'use client';

import { Printer } from 'lucide-react';

export function TombolCetak() {
  return (
    <button className="btn-primer" onClick={() => window.print()}>
      <Printer className="h-4 w-4" /> Cetak / simpan PDF
    </button>
  );
}
