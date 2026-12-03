import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { editions } from '@/db/schema';
import { dateHeure } from '@/lib/format/date';
import { filtresEdition, finalistesPubliees } from '@/modules/candidates/requetes';
import { statutEdition } from '@/modules/edition/statut';
import { MESSAGES } from '@/modules/vote/messages';
import { CandidateCard } from '@/ui/components/CandidateCard';
import { Countdown } from '@/ui/components/Countdown';
import { FiltreLiens } from '@/ui/primitives/Chip';

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ annee: string }>;
}): Promise<Metadata> {
  const { annee } = await params;
  return {
    title: `Les finalistes ${annee}`,
    description: `Découvre les finalistes de la finale digitale ${annee} de Splendide Compétition et vote gratuitement pour ta Splendide.`,
  };
}

export default async function PageFinalistes({
  params,
  searchParams,
}: {
  params: Promise<{ annee: string }>;
  searchParams: Promise<{ categorie?: string }>;
}) {
  const { annee } = await params;
  const { categorie: categorieChoisie } = await searchParams;

  const [e] = await db
    .select()
    .from(editions)
    .where(eq(editions.annee, Number(annee)))
    .limit(1);

  if (!e || !e.estPubliee) notFound();

  // La fenêtre de vote vit sur l'édition, et le statut s'en déduit.
  const votesOuverts = statutEdition(e, new Date()) === 'votes_ouverts';
  const [filtres, toutes] = await Promise.all([
    filtresEdition(e.id),
    finalistesPubliees(e.id),
  ]);

  // Aucune finaliste publiée : on le dit, on n'invente rien. Une édition
  // terminée ne promet pas des finalistes « prochainement » : elle renvoie à
  // son palmarès.
  if (toutes.length === 0) {
    const terminee = Boolean(e.resultatsPubliesLe);
    return (
      <div className="conteneur py-s-16 text-center">
        <h1 className="font-display text-display-l">Les finalistes {e.annee}</h1>
        <p className="mesure mx-auto mt-s-5 text-corps-l text-gris-600">
          {terminee
            ? `L’édition ${e.annee} est terminée et son palmarès est publié. La liste de ses finalistes n’est pas en ligne.`
            : 'Les finalistes seront annoncées prochainement. Reviens bientôt, ou suis la compétition sur nos réseaux.'}
        </p>
        <p className="mt-s-6">
          <Link
            href={terminee ? `/palmares/${e.annee}` : `/edition/${e.annee}`}
            className="font-bold text-rose-600 underline"
          >
            {terminee
              ? `Voir le palmarès ${e.annee}`
              : `Voir le calendrier de l’édition ${e.annee}`}
          </Link>
        </p>
      </div>
    );
  }

  const codeCategorie = categorieChoisie ?? filtres.categories[0]?.code;
  const categorie = filtres.categories.find((c) => c.code === codeCategorie) ?? filtres.categories[0];

  // Les zones ont disparu du modèle : il ne reste qu'un filtre, la catégorie.
  // C'est aussi celle qui compte — c'est dans sa catégorie qu'une finaliste
  // est classée.
  const affichees = toutes.filter((f) => f.categorie.id === categorie?.id);

  const lienCategorie = (code: string) =>
    `/edition/${e.annee}/finalistes?categorie=${encodeURIComponent(code)}`;

  return (
    <div className="conteneur py-s-10">
      <nav aria-label="Fil d’Ariane" className="text-petit text-gris-600">
        <Link href="/" className="underline">
          Accueil
        </Link>
        <span aria-hidden="true"> / </span>
        <Link href={`/edition/${e.annee}`} className="underline">
          Édition {e.annee}
        </Link>
        <span aria-hidden="true"> / </span>
        Finalistes
      </nav>

      <div className="mt-s-5 flex flex-col gap-s-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-display-l">Les {toutes.length} finalistes</h1>
          <p className="mesure mt-s-3 text-corps-l text-gris-600">
            Choisis ta Splendide. Le vote est gratuit, en un clic, sans inscription.
          </p>
        </div>

        {votesOuverts && e.fermetureVotes && (
          <div className="rounded-bloc bg-nuit-900 p-s-5">
            <p className="surtitre text-rose-300">Clôture dans</p>
            <div className="mt-s-3">
              <Countdown echeance={e.fermetureVotes.toISOString()} />
            </div>
            <p className="mt-s-3 text-petit text-gris-500">
              {dateHeure(e.fermetureVotes)}, heure d’Abidjan
            </p>
          </div>
        )}
      </div>

      <div className="mt-s-8 flex flex-col gap-s-4">
        <FiltreLiens
          etiquette="Catégorie"
          variante="onglets"
          actif={categorie?.code ?? ''}
          lien={lienCategorie}
          options={filtres.categories.map((c) => ({
            valeur: c.code,
            libelle: c.nom,
            compte: toutes.filter((f) => f.categorie.id === c.id).length,
          }))}
        />
      </div>

      <p className="mt-s-6 text-petit text-gris-600">
        {affichees.length} finaliste{affichees.length > 1 ? 's' : ''} {categorie?.nom} ·{' '}
        {MESSAGES.uneVoixParJour}
      </p>

      {affichees.length === 0 ? (
        <div className="mt-s-8 rounded-bloc border-2 border-gris-200 p-s-10 text-center">
          <p className="text-corps-l">Aucune finaliste dans cette catégorie.</p>
          <Link
            href={`/edition/${e.annee}/finalistes`}
            className="mt-s-4 inline-flex min-h-cible-candidate items-center rounded-pilule border-2 border-noir px-s-6 font-bold"
          >
            Voir toutes les catégories
          </Link>
        </div>
      ) : (
        <ul className="mt-s-5 grid grid-cols-2 gap-s-4 md:grid-cols-4 md:gap-s-6">
          {affichees.map((f) => (
            <li key={f.slug}>
              <CandidateCard finaliste={f} mode={votesOuverts ? 'vote' : 'fiche'} />
            </li>
          ))}
        </ul>
      )}

      <section className="mt-s-12 rounded-bloc bg-gris-50 p-s-6">
        <h2 className="font-bold">Vote gratuit et vérifié.</h2>
        <p className="mt-s-2 text-petit text-gris-600">
          Un numéro = 1 vote par catégorie et par jour. Les compteurs restent masqués jusqu’aux
          résultats.{' '}
          <Link href="/reglement-des-votes" className="font-bold text-rose-600 underline">
            Règlement des votes
          </Link>
        </p>
      </section>
    </div>
  );
}
