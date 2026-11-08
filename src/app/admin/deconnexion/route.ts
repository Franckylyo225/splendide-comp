import { redirect } from 'next/navigation';
import { fermerSessionAdmin } from '@/modules/admin/auth';

export async function POST() {
  await fermerSessionAdmin();
  redirect('/admin/connexion');
}
