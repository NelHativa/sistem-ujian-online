import { redirect } from 'next/navigation';
import { siswaLogin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function Beranda() {
  redirect((await siswaLogin()) ? '/ujian' : '/login');
}
