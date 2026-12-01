import { redirect } from 'next/navigation';

/** L'étape du code n'existe plus : redirige vers la fiche. */
export async function POST(_requete: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/vote/${slug}`);
}
