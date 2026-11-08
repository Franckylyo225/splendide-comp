import { redirect } from 'next/navigation';
import { fermerSession } from '@/modules/jury/session';

export async function POST() {
  await fermerSession();
  redirect('/jury');
}
