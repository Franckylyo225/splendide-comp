import { redirect } from 'next/navigation';

/** L'étape du numéro n'existe plus : le vote se fait par IP. */
export default async function PageNumero({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/vote/${slug}`);
}
