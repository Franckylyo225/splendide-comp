import { redirect } from 'next/navigation';

/** L'étape du code n'existe plus : le vote se fait par IP. */
export default async function PageCode({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/vote/${slug}`);
}
