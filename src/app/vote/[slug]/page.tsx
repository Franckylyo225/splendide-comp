import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/db/client';
import { candidates, participations } from '@/db/schema';
import { eq, isNotNull } from 'drizzle-orm';
import { env } from '@/lib/env';
import { dateLongue } from '@/lib/format/date';
import {
  contexteEdition,
  contexteParticipation,
  ficheParSlug,
  finalistesPubliees,
  voixDeLEdition,
} from '@/modules/candidates/requetes';
import { MESSAGES, messageErreur } from '@/modules/vote/messages';
import { statutEdition } from '@/modules/edition/statut';
import { etatDeLaFiche } from '@/modules/vote/regles';
import { BadgeCategorie } from '@/ui/primitives/Badge';
import { CandidateCard } from '@/ui/components/CandidateCard';
import { CompteurVoixFiche } from '@/ui/components/CompteurVoix';
import { PhotoCandidate } from '@/ui/components/PhotoCandidate';
import { ShareRow } from '@/ui/components/ShareRow';
import { VideoAnnonce, VideoFacade } from '@/ui/components/VideoFacade';
import { VoteButton, VoteButtonCollant } from '@/ui/components/VoteButton';

export const revalidate = 60;

/** Les fiches des finalistes publiées sont pré-rendues : pendant le pic de
 *  partage, elles sont servies depuis le cache sans toucher la base. */
export async function generateStaticParams() {
  try {
    const lignes = await db
      .select({ slug: candidates.slug })
      .from(participations)
      .innerJoin(candidates, eq(candidates.id, participations.candidateId))
      // Être publiée, c'est être en lice : il n'y a plus de statut de candidate.
      .where(isNotNull(participations.publieeLe));
    return lignes.map((l) => ({ slug: l.slug }));
  } catch {
    // Base indisponible au moment du build : les pages seront rendues à la demande.
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const fiche = await ficheParSlug(slug);
  if (!fiche) return { title: 'Finaliste introuvable' };

  const titre = `Vote pour ${fiche.prenom}`;
  const description =
    `${fiche.prenom} ${fiche.nom}, finaliste ${fiche.categorie.nom}. ` +
    `Vote gratuit pour la finale digitale de Splendide Compétition.`;

  return {
    title: titre,
    description,
    alternates: { canonical: `${env.APP_URL}/vote/${slug}` },
    openGraph: {
      title: `${titre} — Splendide Compétition`,
      description,
      url: `${env.APP_URL}/vote/${slug}`,
      type: 'profile',
      locale: 'fr_FR',
    },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function FicheCandidatePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ e?: string }>;
}) {
  const { slug } = await params;
  const { e } = await searchParams;
  const fiche = await ficheParSlug(slug);
  if (!fiche) notFound();

  const maintenant = new Date();
  const contexte = contexteEdition(fiche);
  const etat = etatDeLaFiche(contexte, contexteParticipation(fiche), maintenant);
  // Le statut plutôt que l'état de la fiche : « déjà voté » est aussi une
  // fenêtre ouverte, et quelqu'un qui vient de voter est le premier à vouloir
  // voir le compteur bouger.
  const votesOuverts = statutEdition(contexte, maintenant) === 'votes_ouverts';

  const lien = `${env.APP_URL}/vote/${slug}`;
  const nomComplet = `${fiche.prenom} ${fiche.nom}`;
  const erreur = messageErreur(e);

  const proprietesVote = {
    slug,
    prenom: fiche.prenom,
    categorie: fiche.categorie.nom,
    lienPartage: lien,
    etatInitial: etat,
    dateOuverture: fiche.edition.ouverture
      ? dateLongue(new Date(fiche.edition.ouverture))
      : undefined,
  };

  const [finalistes, voix] = await Promise.all([
    finalistesPubliees(fiche.edition.id),
    voixDeLEdition(fiche.edition.id),
  ]);

  const memeCategorie = finalistes.filter((f) => f.categorie.id === fiche.categorie.id);
  const autres = memeCategorie.filter((f) => f.slug !== slug).slice(0, 4);

  // La part se calcule sur sa seule catégorie : c'est là que se joue son
  // classement. Comparer ses voix à celles de toute l'édition n'aurait aucun
  // sens, puisque personne ne les lui dispute hors de sa catégorie.
  const sesVoix = voix[fiche.participationId] ?? 0;
  const voixCategorie = memeCategorie.reduce((t, f) => t + (voix[f.participationId] ?? 0), 0);

  return (
    <>
      {erreur && (
        <p role="alert" className="bg-alerte-50 px-s-4 py-s-3 text-center text-alerte-900">
          {erreur}
        </p>
      )}

      {/* Bandeau : tout l'essentiel au-dessus de la ligne de flottaison */}
      <section className="md:conteneur md:grid md:grid-cols-12 md:gap-s-12 md:py-s-12">
        <div className="relative md:col-span-5">
          <div className="relative aspect-[4/5] overflow-hidden md:rounded-bloc">
            <PhotoCandidate
              photoUrl={fiche.photoUrl}
              alt={nomComplet}
              numero={fiche.numero}
              prioritaire
              tailles="(max-width: 768px) 100vw, 480px"
            />
            {/* Sur mobile, le nom est posé sur la photo comme dans la maquette */}
            <div
              className="absolute inset-x-0 bottom-0 p-s-4 md:hidden"
              style={{ background: 'var(--voile-photo)' }}
            >
              <h1 className="font-display text-display-m text-white">{nomComplet}</h1>
              <div className="mt-s-3 flex flex-wrap gap-s-2">
                <BadgeCategorie surSombre>{fiche.categorie.nom}</BadgeCategorie>
              </div>
            </div>
          </div>
        </div>

        <div className="px-s-4 pt-s-4 md:col-span-7 md:px-0 md:pt-0">
          <nav aria-label="Fil d’Ariane" className="hidden text-petit text-gris-600 md:block">
            <Link href={`/edition/${fiche.edition.annee}/finalistes`} className="underline">
              Finalistes {fiche.edition.annee}
            </Link>
            <span aria-hidden="true"> / </span>
            {nomComplet}
          </nav>

          <p className="surtitre mt-s-4 hidden text-rose-600 md:block">
            Finaliste · Édition {fiche.edition.annee}
          </p>
          <h1 className="hidden font-display text-display-l md:mt-s-2 md:block">{nomComplet}</h1>
          <div className="mt-s-4 hidden flex-wrap gap-s-2 md:flex">
            <BadgeCategorie>{fiche.categorie.nom}</BadgeCategorie>
          </div>

          {fiche.activite && <p className="mt-s-4 text-corps-l">{fiche.activite}</p>}

          {/* Les voix : au-dessus du bouton, parce que c'est ce qu'on vient
              voir, et parce que savoir où elle en est décide du clic. Masqué
              tant que les votes ne sont pas ouverts : avant, « 0 voix »
              n'est pas une information, et après la clôture les compteurs
              sont gelés et c'est le palmarès qui parle. */}
          {votesOuverts && (
            <div className="mt-s-5">
              <CompteurVoixFiche
                voix={sesVoix}
                totalCategorie={voixCategorie}
                categorie={fiche.categorie.nom}
              />
            </div>
          )}

          <div id="vote-principal" className="mt-s-5">
            <VoteButton {...proprietesVote} />
          </div>

          <p className="mt-s-3 text-petit text-gris-600">
            Gratuit · 1 vote {fiche.categorie.nom} par jour ·{' '}
            <Link href="/reglement-des-votes" className="font-bold text-rose-600 underline">
              {MESSAGES.reglement}
            </Link>
          </p>

          {fiche.videoRef && (
            <div className="mt-s-5 md:hidden">
              <VideoAnnonce duree="3 min" />
            </div>
          )}

          <div className="mt-s-6 hidden md:block">
            <p className="surtitre mb-s-3 text-gris-600">{MESSAGES.faisVoterTesProches}</p>
            <ShareRow
              lien={lien}
              prenom={fiche.prenom}
              messagePret={MESSAGES.messagePartage(fiche.prenom, lien)}
            />
          </div>
        </div>
      </section>

      {/* Présentation */}
      {fiche.presentation && (
        <section className="conteneur py-s-8">
          <p className="mesure text-corps-l">« {fiche.presentation} »</p>
        </section>
      )}

      {/* Vidéo */}
      {fiche.videoRef && (
        <section className="conteneur py-s-8">
          <h2 className="font-display text-display-s">Regarde sa vente</h2>
          <div className="mt-s-5 md:mx-auto md:max-w-[900px]">
            <VideoFacade
              videoRef={fiche.videoRef}
              titre={`Vidéo de vente de ${nomComplet}`}
              vignetteUrl={fiche.videoVignetteUrl}
              duree="3:00"
            />
          </div>
        </section>
      )}

      {/* Partage mobile */}
      <section className="conteneur py-s-6 md:hidden">
        <p className="surtitre mb-s-3 text-gris-600">{MESSAGES.faisVoterTesProches}</p>
        <ShareRow
          lien={lien}
          prenom={fiche.prenom}
          messagePret={MESSAGES.messagePartage(fiche.prenom, lien)}
        />
      </section>

      <p className="conteneur pb-s-8 text-petit text-gris-600">
        {MESSAGES.uneVoixParJour} ·{' '}
        <Link href="/reglement-des-votes" className="font-bold text-rose-600 underline">
          {MESSAGES.reglement}
        </Link>
      </p>

      {/* Autres finalistes */}
      {autres.length > 0 && (
        <section className="conteneur pb-s-24 md:pb-s-16">
          <h2 className="font-display text-display-s">Autres finalistes</h2>
          <ul className="mt-s-5 grid grid-cols-2 gap-s-4 md:grid-cols-4">
            {autres.map((f) => (
              <li key={f.slug}>
                {/* Toutes de la même catégorie : ici les compteurs se
                    comparent sans réserve. */}
                <CandidateCard
                  finaliste={f}
                  mode={etat === 'ouvert' ? 'vote' : 'fiche'}
                  compact
                  voix={votesOuverts ? (voix[f.participationId] ?? 0) : undefined}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {etat === 'ouvert' && <VoteButtonCollant {...proprietesVote} />}
    </>
  );
}
