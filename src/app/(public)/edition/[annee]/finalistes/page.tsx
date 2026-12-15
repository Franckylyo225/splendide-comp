import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { editions } from '@/db/schema';
import { dateHeure } from '@/lib/format/date';
import { finalistesPubliees, voixDeLEdition } from '@/modules/candidates/requetes';
import { statutEdition } from '@/modules/edition/statut';
import { MESSAGES } from '@/modules/vote/messages';
import { CandidateCard } from '@/ui/components/CandidateCard';
import { Countdown } from '@/ui/components/Countdown';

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
}: {
  params: Promise<{ annee: string }>;
}) {
  const { annee } = await params;

  const [e] = await db
    .select()
    .from(editions)
    .where(eq(editions.annee, Number(annee)))
    .limit(1);

  if (!e || !e.estPubliee) notFound();

  // La fenêtre de vote vit sur l'édition, et le statut s'en déduit.
  const votesOuverts = statutEdition(e, new Date()) === 'votes_ouverts';
  // Plus de filtre à charger : la liste n'est plus découpée par catégorie.
  // Les deux lectures sont indépendantes et chacune a son cache : la liste
  // bouge quand l'équipe la change, les compteurs à chaque tour de cache.
  const [toutes, voix] = await Promise.all([finalistesPubliees(e.id), voixDeLEdition(e.id)]);

  // Tant que personne n'a voté, aucun compteur : dix-sept « 0 voix » à
  // l'ouverture n'apprennent rien et donnent une liste morte. Dès la première
  // voix, toutes les cartes portent le leur, zéros compris.
  const auMoinsUneVoix = Object.values(voix).some((n) => n > 0);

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

      {/* Toutes les finalistes ensemble, dans l'ordre de leur numéro. Pas
          d'onglet par catégorie : la catégorie se lit sur chaque carte, et
          séparer la liste cachait la moitié des finalistes à qui arrivait
          dessus. Le classement, lui, reste par catégorie — c'est le vote qui
          est commun, pas la compétition. */}
      <p className="mt-s-8 text-petit text-gris-600">
        {toutes.length} finaliste{toutes.length > 1 ? 's' : ''} · {MESSAGES.uneVoixParJour}
      </p>

      <ul className="mt-s-5 grid grid-cols-2 gap-s-4 md:grid-cols-4 md:gap-s-6">
        {toutes.map((f) => (
          <li key={f.slug}>
            <CandidateCard
              finaliste={f}
              mode={votesOuverts ? 'vote' : 'fiche'}
              voix={auMoinsUneVoix ? (voix[f.participationId] ?? 0) : undefined}
            />
          </li>
        ))}
      </ul>

      <section className="mt-s-12 rounded-bloc bg-gris-50 p-s-6">
        <h2 className="font-bold">Vote gratuit, sans inscription.</h2>
        <p className="mt-s-2 text-petit text-gris-600">
          Un appareil = 1 vote par jour, toutes catégories confondues. Une seule finaliste reçoit
          ta voix du jour, et tu peux revenir demain. Les compteurs sont publics et se mettent à
          jour en continu, mais le classement final n’est pas celui des voix : le jury en porte une
          part.{' '}
          <Link href="/reglement-des-votes" className="font-bold text-rose-600 underline">
            Règlement des votes
          </Link>
        </p>
      </section>
    </div>
  );
}
