import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, eq, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import { categories, editions, prix } from '@/db/schema';
import { dateLongue } from '@/lib/format/date';
import { formatFcfa } from '@/lib/format/money';
import { donneesAccueil, partsEnPourcents } from '@/modules/edition/accueil';
import { statutEdition } from '@/modules/edition/statut';
import { PartnerGrid, WeightBar } from '@/ui/components/BlocsAccueil';
import { PageHero } from '@/ui/components/PageHero';

export const revalidate = 60;

const MODE: Record<string, string> = {
  score_global: 'Score global : jury, public, ventes',
  vote_public_seul: '100 % vote du public, toutes catégories',
  jury_seul: 'Décidé par le jury',
  decision_organisateur: 'Décidé par l’organisateur',
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ annee: string }>;
}): Promise<Metadata> {
  const { annee } = await params;
  return {
    title: `L’édition ${annee}`,
    description: `Catégories, prix et méthode de classement de l’édition ${annee} de Splendide Compétition.`,
  };
}

export default async function PageEdition({ params }: { params: Promise<{ annee: string }> }) {
  const { annee } = await params;
  const an = Number(annee);
  if (!Number.isInteger(an)) notFound();

  const [e] = await db.select().from(editions).where(eq(editions.annee, an)).limit(1);

  if (!e || !e.estPubliee) notFound();

  const statut = statutEdition(e, new Date());
  const votesOuverts = statut === 'votes_ouverts';
  const parts = partsEnPourcents(Number(e.partPublic));

  const [lesCategories, lesPrix] = await Promise.all([
    db.select().from(categories).where(eq(categories.editionId, e.id)).orderBy(asc(categories.ordre)),
    db.select().from(prix).where(eq(prix.editionId, e.id)).orderBy(asc(prix.ordre)),
  ]);

  const accueil = await donneesAccueil();
  // Liste unique : les mêmes partenaires sur toutes les éditions.
  const partenaires = accueil?.partenaires ?? [];
  const parrain = partenaires.find((p) => p.roleAffiche?.toLowerCase().includes('parrain'));
  const mentor = partenaires.find((p) => p.roleAffiche?.toLowerCase().includes('mentor'));

  const [{ nb: nbFinalistes }] = await db.execute<{ nb: number }>(
    raw`select count(*)::int as nb from participations
        where edition_id = ${e.id} and publiee_le is not null`,
  );

  const premiersPrix = lesPrix.filter((p) => p.modeAttribution === 'score_global');
  const montantPremier = premiersPrix[0]?.montantFcfa;

  return (
    <>
      <PageHero
        surtitre={`Édition ${e.annee}${votesOuverts ? ' · finale digitale en cours' : ''}`}
        titre={e.libelle}
        sousTitre={`${lesCategories.length} catégories · les prix et la méthode de classement.`}
        filAriane={[{ libelle: `Édition ${e.annee}` }]}
        photoUrl="/pages/edition.webp"
        photoAttendue="Visuel officiel de l’édition : les candidates sur le terrain."
        action={
          votesOuverts
            ? { libelle: 'Voter pour les finalistes', href: `/edition/${e.annee}/finalistes` }
            : undefined
        }
        actionSecondaire={
          e.description ? { libelle: 'Le programme', href: '#programme' } : undefined
        }
      />

      <section className="conteneur py-s-12 md:py-s-16">
        <dl className="grid gap-s-6 sm:grid-cols-2 md:grid-cols-4">
          <div className="border-t-2 border-rose-500 pt-s-4">
            <dt className="surtitre text-gris-600">Catégories</dt>
            <dd className="mt-s-2 font-bold">
              {lesCategories.length > 0
                ? lesCategories.map((c) => c.nom).join(' · ')
                : 'À confirmer'}
            </dd>
          </div>
          <div className="border-t-2 border-rose-500 pt-s-4">
            <dt className="surtitre text-gris-600">Finalistes</dt>
            {/* Compté, non annoncé : un nombre promis d'avance et démenti
                ensuite vaut moins que le nombre réel. */}
            <dd className="mt-s-2 font-bold">{nbFinalistes}</dd>
          </div>
          <div className="border-t-2 border-rose-500 pt-s-4">
            <dt className="surtitre text-gris-600">Premiers prix</dt>
            <dd className="mt-s-2 font-bold">
              {montantPremier
                ? `${premiersPrix.length} × ${formatFcfa(montantPremier)}`
                : 'À confirmer'}
            </dd>
          </div>
          <div className="border-t-2 border-rose-500 pt-s-4">
            <dt className="surtitre text-gris-600">Cérémonie</dt>
            <dd className="mt-s-2 font-bold">
              {e.lieuCeremonie ?? 'Lieu à confirmer'}
              {e.dateCeremonie
                ? ` · ${dateLongue(new Date(e.dateCeremonie), { annee: true })}`
                : e.resultatsPubliesLe
                  ? ''
                  : ' · date à venir'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Le programme. Les étapes ne sont plus un écran par étape mais du
          texte libre, saisi en back-office : une frise réglée dans sept
          formulaires coûtait plus à tenir qu'elle ne rapportait. Une édition
          sans description n'affiche rien, plutôt qu'une section vide. */}
      {e.description && (
        <section id="programme" className="conteneur scroll-mt-s-10 pb-s-16 md:pb-s-24">
          <p className="surtitre text-rose-600">Le programme</p>
          <h2 className="mt-s-3 font-display text-display-m">
            Comment se déroule l’édition {e.annee}
          </h2>
          <div className="mesure mt-s-8 whitespace-pre-line text-corps-l text-gris-700">
            {e.description}
          </div>
        </section>
      )}

      {/* Prix */}
      <section className="conteneur pb-s-16 md:pb-s-24">
        <p className="surtitre text-rose-600">Les prix {e.annee}</p>
        <h2 className="mt-s-3 font-display text-display-m">Ce qui est en jeu</h2>

        <ul className="mt-s-8 divide-y divide-gris-200 border-y border-gris-200">
          {lesPrix.map((p) => (
            <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-s-3 py-s-5">
              <span>
                <span className="block font-bold">{p.nom}</span>
                <span className="block text-petit text-gris-600">
                  {p.description ?? MODE[p.modeAttribution]}
                </span>
              </span>
              <span className="font-display text-titre-m">
                {p.montantFcfa !== null ? formatFcfa(p.montantFcfa) : 'Montant à annoncer'}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Méthode de calcul */}
      <section id="classement" className="bg-gris-50 py-s-16 md:py-s-20">
        <div className="conteneur">
          <p className="surtitre text-rose-600">Transparence</p>
          <h2 className="mt-s-3 font-display text-display-m">Comment le classement est calculé</h2>

          <div className="mt-s-8 grid gap-s-8 md:grid-cols-2 md:gap-s-12">
            <div className="mesure space-y-s-4">
              <p>
                Dans chaque catégorie, deux notes comptent. Le vote du public est ramené sur 20 par
                rapport à la première de la catégorie : celle qui reçoit le plus de voix obtient
                le maximum, les autres en proportion. La note du jury est déjà sur 20. Le score
                final additionne les deux selon leur part.
              </p>
              <p>
                En cas d’égalité : le jury départage, puis le vote du public, puis la date du
                premier vote reçu. Les résultats sont gelés à la proclamation et vérifiables.
              </p>
              <p>
                <Link href="/reglement-des-votes" className="font-bold text-rose-600 underline">
                  Lire le règlement des votes
                </Link>
              </p>
            </div>

            <div>
              <WeightBar jury={parts.jury} publicPct={parts.public} />
              <dl className="mt-s-6 space-y-s-3">
                <div className="flex justify-between border-b border-gris-200 pb-s-2">
                  <dt>Note du jury</dt>
                  <dd className="font-bold">{parts.jury} %</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Vote du public</dt>
                  <dd className="font-bold">{parts.public} %</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* Les catégories. Les zones ont quitté le modèle : elles vivent
          désormais dans la description de l'édition, en texte libre. */}
      <section className="conteneur py-s-16 md:py-s-24">
        <h2 className="font-display text-display-s">Les catégories</h2>
        <ul className="mt-s-5 grid gap-s-4 md:grid-cols-2">
          {lesCategories.map((c) => (
            <li key={c.id} className="rounded-bloc border-2 border-gris-200 p-s-5">
              <p className="font-bold">{c.nom}</p>
              {c.descriptionSimple && <p className="mt-s-2 text-gris-600">{c.descriptionSimple}</p>}
            </li>
          ))}
        </ul>
      </section>

      {/* Les garants : bloc masqué tant que rien n'est publié */}
      {(parrain || mentor) && (
        <section className="conteneur pb-s-16 md:pb-s-24">
          <p className="surtitre text-rose-600">Les garants</p>
          <h2 className="mt-s-3 font-display text-display-m">Parrain et mentor</h2>

          <div className="mt-s-8 grid gap-s-6 md:grid-cols-3">
            {parrain && (
              <div className="rounded-bloc bg-gris-50 p-s-6">
                <p className="surtitre text-gris-600">Parrain</p>
                <p className="mt-s-2 font-bold">{parrain.nom}</p>
              </div>
            )}
            {mentor && (
              <div className="rounded-bloc bg-gris-50 p-s-6">
                <p className="surtitre text-gris-600">Mentor</p>
                <p className="mt-s-2 font-bold">{mentor.nom}</p>
              </div>
            )}
          </div>
        </section>
      )}

      {partenaires.length > 0 && (
        <section className="conteneur pb-s-20">
          <h2 className="surtitre text-gris-600">Nos partenaires</h2>
          <div className="mt-s-6">
            <PartnerGrid partenaires={partenaires} />
          </div>
        </section>
      )}
    </>
  );
}
