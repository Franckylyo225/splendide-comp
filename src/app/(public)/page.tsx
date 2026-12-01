import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { formatFcfa } from '@/lib/format/money';
import { finalistesPubliees } from '@/modules/candidates/requetes';
import { donneesAccueil, type TextePhase } from '@/modules/edition/accueil';
import { frise } from '@/modules/edition/etapes';
import { CandidateCard } from '@/ui/components/CandidateCard';
import { PhaseHero } from '@/ui/components/PhaseHero';
import { PhotoCandidate } from '@/ui/components/PhotoCandidate';
import {
  BandeauRose,
  CeQuOnJuge,
  CtaDouble,
  FaqListe,
  PartnerGrid,
  PrizeCard,
  QuoteBlock,
  StatCard,
  StepTimeline,
  WeightBar,
} from '@/ui/components/BlocsAccueil';

export const revalidate = 60;

export const metadata: Metadata = {
  description:
    'Splendide Compétition récompense les meilleures vendeuses de Côte d’Ivoire. Vote gratuitement pour ta Splendide pendant la finale digitale.',
};

/** Texte de repli si le back-office n'a pas encore saisi celui de la phase :
 *  neutre, jamais inventé. */
const REPLI: TextePhase = {
  surtitre: 'Splendide Compétition',
  ligne1: 'La compétition',
  ligne2: 'commerciale',
  accent: 'féminine',
  sous_titre:
    'Splendide Compétition récompense les meilleures vendeuses de Côte d’Ivoire, avec ou sans diplôme.',
  action: 'Découvrir le concours',
};

export default async function Accueil() {
  const donnees = await donneesAccueil();

  if (!donnees) {
    return (
      <div className="conteneur py-s-24 text-center">
        <h1 className="font-display text-display-l">Splendide Compétition</h1>
        <p className="mesure mx-auto mt-s-5 text-corps-l text-gris-600">
          Le site est en cours de préparation.
        </p>
      </div>
    );
  }

  const { edition, vitrine, texte, faq, chiffres, prix, partenaires, laureates } = donnees;
  const phase = edition.phase;
  const votesOuverts = phase === 'votes_ouverts';
  const sansCompetition = phase === 'resultats' || phase === 'archivee';

  const etapes = frise(donnees.etapes, phase);
  const finalistes = await finalistesPubliees(edition.id);
  const montrerFinalistes =
    finalistes.length > 0 &&
    (phase === 'competition_en_cours' || phase === 'votes_ouverts' || phase === 'votes_clos');

  const categoriePremiere = donnees.categories[0];
  const apercu = finalistes.filter((f) => f.categorie.id === categoriePremiere?.id).slice(0, 4);

  const action = sansCompetition
    ? { href: '/palmares', coeur: false }
    : votesOuverts
      ? { href: '/finalistes', coeur: true }
      : { href: `/edition/${edition.annee}`, coeur: false };

  const zonesFinalistes = [...new Set(finalistes.map((f) => f.zone?.nom).filter(Boolean))].join(
    ' et ',
  );

  const prixPrincipaux = prix.filter((p) => p.modeAttribution === 'score_global');
  const prixPublic = prix.find((p) => p.modeAttribution === 'vote_public_seul');
  const autresPrix = prix.filter(
    (p) => p.modeAttribution === 'decision_organisateur' || p.modeAttribution === 'jury_seul',
  );

  return (
    <>
      <PhaseHero
        texte={texte ?? REPLI}
        actionHref={action.href}
        avecCoeur={action.coeur}
        actionSecondaire={{ libelle: 'Comment ça marche', href: '/le-concept' }}
        fermeture={votesOuverts ? edition.fermeture : null}
        photo={{
          src: '/accueil/hero-splendide.webp',
          alt: 'Une candidate de Splendide Compétition en t-shirt rose, bras croisés.',
        }}
      />

      {/* Le bandeau ne compte que ce qui existe : hors compétition, aucun
          nombre de finalistes n'est annoncé. */}
      <BandeauRose
        mentions={[
          'Compétition commerciale féminine',
          finalistes.length > 0
            ? `${finalistes.length} finalistes`
            : vitrine
              ? `Palmarès ${vitrine.annee}`
              : null,
          zonesFinalistes || edition.regionHonneur || 'Côte d’Ivoire',
          'Ce n’est pas un concours de beauté',
        ].filter((m): m is string => Boolean(m))}
      />

      {/* Le concours en 30 secondes */}
      <section className="conteneur py-s-16 md:py-s-24">
        <div className="grid gap-s-8 md:grid-cols-2 md:gap-s-16">
          <div>
            <p className="surtitre text-rose-600">Le concours en 30 secondes</p>
            <h2 className="mt-s-3 font-display text-display-m">
              Elles vendent. Tu votes. Le jury tranche.
            </h2>
          </div>
          <p className="text-corps-l text-encre2">
            Splendide Compétition récompense les meilleures vendeuses de Côte d’Ivoire. Pas leur
            apparence : leur talent pour vendre. Chaque année, des centaines de femmes s’inscrivent.
            Au bout de plusieurs mois de formation et de vente, deux d’entre elles gagnent{' '}
            {formatFcfa(1_000_000)}.
          </p>
        </div>

        <ol className="mt-s-12 grid gap-s-4 md:grid-cols-3">
          {[
            {
              n: '01',
              titre: 'Elles vendent',
              texte:
                'Des femmes de 20 à 40 ans, avec ou sans diplôme, se forment puis vendent de vrais produits sur le terrain. Leurs ventes réelles comptent.',
              classe: 'bg-rose-50 text-noir',
            },
            {
              n: '02',
              titre: 'Tu votes',
              texte:
                'Pendant la finale digitale, regarde leur vidéo de vente et vote. C’est gratuit : 1 vote par catégorie, chaque jour.',
              classe: 'bg-nuit-900 text-white',
            },
            {
              n: '03',
              titre: 'Le jury tranche',
              texte:
                'Des professionnels notent chaque vente sur six critères. Jury, public et ventes donnent le classement final.',
              classe: 'bg-gris-50 text-noir',
            },
          ].map((t) => (
            <li key={t.n} className={`rounded-bloc p-s-6 ${t.classe}`}>
              <p className="font-display text-display-s opacity-40">{t.n}</p>
              <p className="mt-s-3 font-display text-titre-m">{t.titre}</p>
              <p className="mt-s-3">{t.texte}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Finalistes */}
      {montrerFinalistes && (
        <section className="conteneur pb-s-16 md:pb-s-24">
          <div className="flex flex-wrap items-end justify-between gap-s-4">
            <div>
              <p className="surtitre text-rose-600">Finale digitale {edition.annee}</p>
              <h2 className="mt-s-3 font-display text-display-m">Choisis ta Splendide</h2>
            </div>
            <Link
              href={`/edition/${edition.annee}/finalistes`}
              className="inline-flex min-h-cible-candidate items-center gap-s-2 font-bold text-rose-600 underline"
            >
              Voir les {finalistes.length} finalistes
              <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>

          <ul className="mt-s-8 grid grid-cols-2 gap-s-4 md:grid-cols-4 md:gap-s-6">
            {apercu.map((f) => (
              <li key={f.slug}>
                <CandidateCard finaliste={f} mode={votesOuverts ? 'vote' : 'fiche'} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Comment on gagne */}
      <section className="conteneur pb-s-16 md:pb-s-24">
        <p className="surtitre text-rose-600">Comment on gagne</p>
        <h2 className="mt-s-3 font-display text-display-m">Trois notes, un classement transparent</h2>

        <div className="mt-s-8 grid gap-s-8 md:grid-cols-2 md:gap-s-12">
          <div>
            <WeightBar
              jury={edition.poids.jury}
              publicPct={edition.poids.public}
              ventes={edition.poids.ca}
            />
            <p className="mt-s-4 text-gris-600">
              Le classement se fait dans chaque catégorie. Les votes sont gelés à la clôture et
              vérifiables.{' '}
              <Link href={`/edition/${edition.annee}#classement`} className="font-bold text-rose-600 underline">
                Voir la méthode
              </Link>
            </p>
          </div>

          <div className="space-y-s-3">
            {prixPrincipaux.map((p) => (
              <PrizeCard key={p.id} nom={p.nom} montantFcfa={p.montantFcfa} />
            ))}
            {prixPublic && (
              <PrizeCard
                nom={prixPublic.nom}
                montantFcfa={prixPublic.montantFcfa}
                description="Décidé à 100 % par ton vote"
                variante="rose"
              />
            )}
            {autresPrix.length > 0 && (
              <p className="text-petit text-gris-600">
                Et aussi : {autresPrix.map((p) => p.nom.toLowerCase()).join(', ')}, lots des
                sponsors, financements.
              </p>
            )}
            {sansCompetition && (
              <p className="text-petit text-gris-600">
                Montants de l’édition {edition.annee}. Ceux de la prochaine édition seront annoncés
                ici.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Où en est la compétition */}
      {etapes.length > 0 && (
        <section className="conteneur pb-s-16 md:pb-s-24">
          <div className="flex flex-wrap items-end justify-between gap-s-4">
            <div>
              <p className="surtitre text-rose-600">
                Édition {edition.annee}
                {edition.regionHonneur ? ` · région à l’honneur : ${edition.regionHonneur}` : ''}
              </p>
              <h2 className="mt-s-3 font-display text-display-m">Où en est la compétition</h2>
            </div>
            <Link
              href={`/edition/${edition.annee}`}
              className="inline-flex min-h-cible-candidate items-center gap-s-2 font-bold text-rose-600 underline"
            >
              Le programme complet
              <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-s-10">
            <StepTimeline etapes={etapes} />
          </div>
        </section>
      )}

      {/* Chiffres de l'édition précédente */}
      {chiffres.length > 0 && vitrine && (
        <section className="bg-nuit-900 py-s-16 text-white md:py-s-24">
          <div className="conteneur">
            <div className="flex flex-wrap items-end justify-between gap-s-4">
              <h2 className="font-display text-display-m">
                En {vitrine.annee}, <span className="text-rose-300">ça a payé</span>
              </h2>
              <Link
                href={`/palmares/${vitrine.annee}`}
                className="min-h-cible-candidate font-bold underline"
              >
                Voir le palmarès {vitrine.annee}
              </Link>
            </div>

            <div className="mt-s-10 grid gap-s-8 sm:grid-cols-2 md:grid-cols-4">
              {chiffres.map((c) => (
                <StatCard key={c.libelle} valeur={c.valeur} libelle={c.libelle} sombre />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Lauréates, en phase résultats */}
      {sansCompetition && laureates.length > 0 && (
        <section className="conteneur py-s-16 md:py-s-24">
          <p className="surtitre text-rose-600">Palmarès {vitrine?.annee ?? edition.annee}</p>
          <h2 className="mt-s-3 font-display text-display-m">Les lauréates</h2>

          <ul className="mt-s-8 grid gap-s-6 md:grid-cols-3">
            {laureates.slice(0, 3).map((l) => (
              <li key={`${l.prix}-${l.slug}`} className="overflow-hidden rounded-bloc border-2 border-gris-200">
                <div className="relative aspect-[4/5]">
                  <PhotoCandidate photoUrl={null} alt="" numero={l.numero} tailles="(max-width: 768px) 90vw, 360px" />
                  {l.montantFcfa !== null && (
                    <span className="absolute bottom-s-3 left-s-3 rounded-pilule bg-rose-500 px-s-4 py-s-2 font-display text-titre-m text-white">
                      {formatFcfa(l.montantFcfa)}
                    </span>
                  )}
                </div>
                <div className="p-s-5">
                  <p className="surtitre text-rose-600">{l.prix}</p>
                  <p className="mt-s-2 font-display text-titre-m">
                    {l.prenom} {l.nom}
                  </p>
                  {l.activite && <p className="mt-s-2 text-petit text-gris-600">{l.activite}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* La prochaine édition. Aucune date n'est annoncée tant que l'équipe n'en
          a pas saisi : le bloc dit seulement où elles apparaîtront. */}
      {sansCompetition && (
        <section className="bg-rose-50 py-s-16 md:py-s-20">
          <div className="conteneur grid gap-s-8 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <p className="surtitre text-rose-600">La suite</p>
              <h2 className="mt-s-3 font-display text-display-m">La prochaine édition</h2>
              <p className="mesure mt-s-4 text-corps-l text-encre2">
                Les dates ne sont pas encore annoncées. Dès qu’elles le seront, tout apparaîtra
                ici : ouverture des inscriptions, étapes de la compétition, finale digitale et
                cérémonie. D’ici là, le concept et le palmarès racontent comment ça se joue.
              </p>
            </div>
            <div className="flex flex-wrap gap-s-3">
              <Link
                href="/le-concept"
                className="inline-flex min-h-cible items-center rounded-pilule bg-noir px-s-6 font-bold text-white"
              >
                Comment ça marche
              </Link>
              <Link
                href="/contact"
                className="inline-flex min-h-cible items-center rounded-pilule border-2 border-noir px-s-6 font-bold"
              >
                Être prévenue
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Pas un concours de beauté.
          Marge haute explicite : cette section suit la bande sombre des
          chiffres, dont la marge intérieure s'arrête au bord du fond. Sans
          elle, la citation colle à la bande. */}
      <section className="conteneur py-s-16 md:py-s-24">
        <div className="grid gap-s-10 md:grid-cols-2 md:gap-s-16">
          <div>
            <QuoteBlock
              avant="Les femmes pourraient apprendre à vendre"
              accent="au lieu de se vendre."
              source="Programme Splendide · Gouli & Co"
            />
          </div>
          <div className="space-y-s-6">
            <CeQuOnJuge
              juge={['Le produit', 'L’argumentaire', 'La persuasion', 'Les ventes réelles']}
              pasJuge={['Le physique', 'La tenue', 'Le diplôme']}
            />
            <Link
              href="/le-concept"
              className="group flex items-center justify-between gap-s-4 rounded-bloc border-2 border-gris-200 p-s-5 hover:border-noir"
            >
              <span>
                <span className="block font-bold">Porté par Gouli &amp; Co</span>
                <span className="block text-petit text-gris-600">
                  Programme Splendide · finaliste IMPACT JEUNE
                </span>
              </span>
              <ArrowRight
                size={24}
                strokeWidth={2}
                aria-hidden="true"
                className="shrink-0 text-rose-600 transition-transform duration-normale group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ du vote */}
      {faq.length > 0 && (
        <section className="conteneur pb-s-16 md:pb-s-24">
          <h2 className="font-display text-display-s">Tes questions sur le vote</h2>
          <div className="mesure mt-s-6">
            <FaqListe questions={faq} />
          </div>
        </section>
      )}

      {/* Partenaires */}
      {partenaires.length > 0 && (
        <section className="conteneur pb-s-16 md:pb-s-24">
          {/* Liste unique de partenaires : le titre ne cite pas d'édition. */}
          <h2 className="surtitre text-gris-600">Ils soutiennent Splendide Compétition</h2>
          <div className="mt-s-6">
            <PartnerGrid partenaires={partenaires} />
          </div>
        </section>
      )}

      <section className="conteneur pb-s-20 md:pb-s-28">
        <CtaDouble inscriptionsOuvertes={false} />
      </section>
    </>
  );
}
