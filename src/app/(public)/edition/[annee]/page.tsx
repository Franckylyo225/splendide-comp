import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { categories, editions, jures, phases, prix, reglesDeVote, zones } from '@/db/schema';
import { dateLongue } from '@/lib/format/date';
import { formatFcfa } from '@/lib/format/money';
import { donneesAccueil } from '@/modules/edition/accueil';
import { frise, type Etape } from '@/modules/edition/etapes';
import { PartnerGrid, StepTimeline, WeightBar } from '@/ui/components/BlocsAccueil';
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
    description: `Calendrier, zones, catégories, prix et jury de l’édition ${annee} de Splendide Compétition.`,
  };
}

export default async function PageEdition({ params }: { params: Promise<{ annee: string }> }) {
  const { annee } = await params;
  const an = Number(annee);
  if (!Number.isInteger(an)) notFound();

  const [ligne] = await db
    .select({ edition: editions, regles: reglesDeVote })
    .from(editions)
    .leftJoin(reglesDeVote, eq(reglesDeVote.editionId, editions.id))
    .where(eq(editions.annee, an))
    .limit(1);

  if (!ligne || !ligne.edition.estPubliee) notFound();
  const e = ligne.edition;

  const [lesZones, lesCategories, lesPhases, lesPrix, leJury] = await Promise.all([
    db.select().from(zones).where(eq(zones.editionId, e.id)).orderBy(asc(zones.ordre)),
    db.select().from(categories).where(eq(categories.editionId, e.id)).orderBy(asc(categories.ordre)),
    db.select().from(phases).where(eq(phases.editionId, e.id)).orderBy(asc(phases.ordre)),
    db.select().from(prix).where(eq(prix.editionId, e.id)).orderBy(asc(prix.ordre)),
    db.select().from(jures).where(eq(jures.editionId, e.id)).orderBy(asc(jures.nom)),
  ]);

  const accueil = await donneesAccueil();
  // Liste unique : les mêmes partenaires sur toutes les éditions.
  const partenaires = accueil?.partenaires ?? [];
  const jurePublies = leJury.filter((j) => j.publie);
  const parrain = partenaires.find((p) => p.roleAffiche?.toLowerCase().includes('parrain'));
  const mentor = partenaires.find((p) => p.roleAffiche?.toLowerCase().includes('mentor'));

  const etapes = frise(
    lesPhases.map(
      (p): Etape => ({
        code: p.code,
        nom: p.nom,
        description: p.description,
        dureeAffichee: p.dureeAffichee,
        dateDebut: p.dateDebut,
        dateFin: p.dateFin,
        estActive: p.estActive,
        ordre: p.ordre,
      }),
    ),
    e.phaseCourante,
  );

  const premiersPrix = lesPrix.filter((p) => p.modeAttribution === 'score_global');
  const montantPremier = premiersPrix[0]?.montantFcfa;

  return (
    <>
      <PageHero
        surtitre={`Édition ${e.annee}${
          e.phaseCourante === 'votes_ouverts' ? ' · finale digitale en cours' : ''
        }`}
        titre={e.regionHonneur ? 'Région à l’honneur :' : e.libelle}
        accent={e.regionHonneur ?? undefined}
        sousTitre={
          lesZones.length > 0
            ? `${lesZones.map((z) => z.nom).join(' · ')} · ${lesCategories.length} catégories · ${
                e.nbFinalistesParCategorie
              } finalistes par catégorie.`
            : `Le calendrier, les prix et les garants de l’édition ${e.annee}.`
        }
        filAriane={[{ libelle: `Édition ${e.annee}` }]}
        photoAttendue="Visuel officiel de l’édition : les candidates sur le terrain, dans la région à l’honneur."
        action={
          e.phaseCourante === 'votes_ouverts'
            ? { libelle: 'Voter pour les finalistes', href: `/edition/${e.annee}/finalistes` }
            : undefined
        }
        actionSecondaire={
          lesPhases.length > 0 ? { libelle: 'Le programme', href: '#programme' } : undefined
        }
      />

      <section className="conteneur py-s-12 md:py-s-16">
        <dl className="grid gap-s-6 sm:grid-cols-2 md:grid-cols-4">
          <div className="border-t-2 border-rose-500 pt-s-4">
            <dt className="surtitre text-gris-600">Zones</dt>
            <dd className="mt-s-2 font-bold">
              {lesZones.length > 0 ? lesZones.map((z) => z.nom).join(' · ') : 'À confirmer'}
            </dd>
          </div>
          <div className="border-t-2 border-rose-500 pt-s-4">
            <dt className="surtitre text-gris-600">Finalistes</dt>
            <dd className="mt-s-2 font-bold">
              {e.nbFinalistesParCategorie} par catégorie
            </dd>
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

      {/* Programme. Une édition archivée peut n'avoir aucune étape enregistrée :
          mieux vaut ne rien afficher que « 0 étapes jusqu'à la cérémonie ». */}
      {etapes.length > 0 && (
        <section id="programme" className="conteneur scroll-mt-s-10 pb-s-16 md:pb-s-24">
          <p className="surtitre text-rose-600">Le programme</p>
          <h2 className="mt-s-3 font-display text-display-m">
            {etapes.length} étapes jusqu’à la cérémonie
          </h2>
          <p className="mesure mt-s-3 text-gris-600">
            Une étape sans date affiche «&nbsp;Dates à venir&nbsp;». Nous ne publions jamais une
            date non confirmée.
          </p>
          <div className="mt-s-10">
            <StepTimeline etapes={etapes} />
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
                Dans chaque catégorie, trois notes sont ramenées entre 0 et 1. La première de chaque
                note vaut 1. Le score final les additionne selon leur poids.
              </p>
              <p>
                En cas d’égalité : le jury départage, puis les ventes, puis la date du premier vote
                reçu. Les résultats sont gelés à la clôture et vérifiables.
              </p>
              <p>
                <Link href="/reglement-des-votes" className="font-bold text-rose-600 underline">
                  Lire le règlement des votes
                </Link>
              </p>
            </div>

            <div>
              <WeightBar
                jury={Math.round(Number(e.poidsJury) * 100)}
                publicPct={Math.round(Number(e.poidsPublic) * 100)}
                ventes={Math.round(Number(e.poidsCa) * 100)}
              />
              <dl className="mt-s-6 space-y-s-3">
                <div className="flex justify-between border-b border-gris-200 pb-s-2">
                  <dt>Note du jury</dt>
                  <dd className="font-bold">{Math.round(Number(e.poidsJury) * 100)} %</dd>
                </div>
                <div className="flex justify-between border-b border-gris-200 pb-s-2">
                  <dt>Vote du public</dt>
                  <dd className="font-bold">{Math.round(Number(e.poidsPublic) * 100)} %</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Chiffre d’affaires en compétition</dt>
                  <dd className="font-bold">{Math.round(Number(e.poidsCa) * 100)} %</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* Catégories et zones */}
      <section className="conteneur py-s-16 md:py-s-24">
        <div className="grid gap-s-10 md:grid-cols-2">
          <div>
            <h2 className="font-display text-display-s">Les catégories</h2>
            <ul className="mt-s-5 space-y-s-4">
              {lesCategories.map((c) => (
                <li key={c.id} className="rounded-bloc border-2 border-gris-200 p-s-5">
                  <p className="font-bold">{c.nom}</p>
                  {c.descriptionSimple && (
                    <p className="mt-s-2 text-gris-600">{c.descriptionSimple}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-display text-display-s">Les zones</h2>
            <ul className="mt-s-5 space-y-s-4">
              {lesZones.map((z) => (
                <li key={z.id} className="rounded-bloc border-2 border-gris-200 p-s-5">
                  <p className="font-bold">{z.nom}</p>
                  {z.nbQualifiees && (
                    <p className="mt-s-2 text-gris-600">
                      {z.nbQualifiees} qualifiées
                      {z.nbProspection ? `, ${z.nbProspection} en prospection` : ''}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Les garants : bloc masqué tant que rien n'est publié */}
      {(parrain || mentor || jurePublies.length > 0) && (
        <section className="conteneur pb-s-16 md:pb-s-24">
          <p className="surtitre text-rose-600">Les garants</p>
          <h2 className="mt-s-3 font-display text-display-m">Parrain, mentor et jury</h2>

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
            {jurePublies.length > 0 && (
              <div className="rounded-bloc bg-gris-50 p-s-6">
                <p className="surtitre text-gris-600">Jury</p>
                <ul className="mt-s-2">
                  {jurePublies.map((j) => (
                    <li key={j.id}>
                      <span className="font-bold">{j.nom}</span>
                      {j.fonction && <span className="text-gris-600"> — {j.fonction}</span>}
                    </li>
                  ))}
                </ul>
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
