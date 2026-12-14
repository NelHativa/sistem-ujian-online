import { notFound, redirect } from 'next/navigation';
import { adminLogin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Alamat login admin sengaja tidak diungkap: tanpa login admin, /admin tampil 404. */
export default async function Admin() {
  if (await adminLogin()) redirect('/admin/beranda');
  notFound();
}
