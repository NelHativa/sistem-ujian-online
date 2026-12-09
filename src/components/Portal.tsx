'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Merender anak langsung di bawah <body>. Wajib untuk overlay `fixed inset-0` di dalam halaman staf:
 * `<main data-masuk>` beranimasi `transform`, dan di Chrome leluhur seperti itu memotong anak `position: fixed`
 * sebatas kotaknya sendiri (lapisan gelap modal tidak menutup header & bagian bawah layar).
 */
export function Portal({ children }: { children: React.ReactNode }) {
  const [siap, setSiap] = useState(false);
  useEffect(() => setSiap(true), []);
  return siap ? createPortal(children, document.body) : null;
}
