import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT } from '@/lib/contact';
import { formatFcfa } from '@/lib/format/money';
import { donneesAccueil } from '@/modules/edition/accueil';
import { CtaDouble, QuoteBlock } from '@/ui/components/BlocsAccueil';
import { PageHero } from '@/ui/components/PageHero';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Le concept',
  description:
    'Splendide Compétition est une compétition commerciale féminine, pas un concours de beauté : on y juge la vente, la compétence et l’autonomie.',
};

const CE_QUON_JUGE = [
  ['Le produit.', 'Est-il bien montré et expliqué ?'],
  ['L’argumentaire.', 'Bénéfices, prix, réponses aux objections.'],
  ['La persuasion.', 'Conviction, énergie, posture.'],
  ['Les ventes réelles.', 'Le chiffre d’affaires réalisé pendant la compétition.'],
];

const CE_QUON_NE_JUGE_PAS = [
  ['Le physique.', 'Aucun critère d’apparence.'],
  ['La tenue.', 'Le t-shirt rose suffit.'],
  ['Le diplôme.', 'Les autodidactes ont leur propre catégorie.'],
];

export default async function PageConcept() {
  const donnees = await donneesAccueil();

  // La dotation la plus élevée de l'édition, prise en base : c'est le chiffre
  // que la campagne met en avant, et il ne doit pas être écrit deux fois.
  const dotation = Math.max(0, ...(donnees?.prix ?? []).map((p) => p.montantFcfa ?? 0));

  return (
    <>
      <PageHero
        surtitre="Le concept"
        // La voix de la campagne 2026, mot pour mot : c'est elle que les
        // candidates ont vue sur les affiches et sur les réseaux, et le
        // français d'ici porte mieux que n'importe quelle reformulation.
        titre="Tu dis tu sais vendre non ?"
        accent="Prouve-le et gagne !"
        sousTitre={`Une compétition commerciale, pas un concours de beauté : ici, c’est la vente qui décide, et rien d’autre. Commerçantes instruites ou non, diplômées en quête d’emploi.${
          dotation > 0
            ? ` ${formatFcfa(dotation)} à gagner, plus des lots, des primes et des avantages.`
            : ''
        }`}
        filAriane={[{ libelle: 'Le concept' }]}
        photoUrl="/pages/le-concept.webp"
        photoAttendue="Une candidate en t-shirt rose présente un produit à une cliente sur un marché d’Abidjan. Plan large, lumière naturelle."
        action={{ libelle: 'Candidater', href: '/candidater' }}
        actionSecondaire={{ libelle: 'Les conditions', href: '/conditions-participation' }}
      />

      <section className="conteneur py-s-16 md:py-s-24">
        <div className="grid gap-s-8 md:grid-cols-2">
          <div className="rounded-bloc bg-succes-50 p-s-8">
            <h2 className="font-display text-display-s text-succes-900">Ici, on juge la vente</h2>
            <dl className="mt-s-6 space-y-s-5">
              {CE_QUON_JUGE.map(([titre, detail]) => (
                <div key={titre}>
                  <dt className="font-bold">{titre}</dt>
                  <dd className="text-gris-600">{detail}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-bloc bg-gris-50 p-s-8">
            <h2 className="font-display text-display-s text-gris-600">On ne juge pas</h2>
            <dl className="mt-s-6 space-y-s-5">
              {CE_QUON_NE_JUGE_PAS.map(([titre, detail]) => (
                <div key={titre}>
                  <dt className="font-bold">{titre}</dt>
                  <dd className="text-gris-600">{detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="bg-nuit-900 py-s-16 text-white md:py-s-20">
        <div className="conteneur grid gap-s-10 md:grid-cols-2">
          <QuoteBlock avant="Les femmes pourraient apprendre et savoir vendre au lieu de se vendre pour être autonomes et épanouies." />
          <QuoteBlock avant="Celui ou celle qui sait vendre ne peut jamais mourir de faim et subir le chômage." />
          <p className="surtitre text-rose-300 md:col-span-2">
            Messages clés du Programme Splendide
          </p>
        </div>
      </section>

      {/* Catégories */}
      {donnees && donnees.categories.length > 0 && (
        <section className="conteneur py-s-16 md:py-s-24">
          <h2 className="font-display text-display-m">Deux catégories</h2>
          <ul className="mt-s-8 grid gap-s-6 md:grid-cols-2">
            {donnees.categories.map((c) => {
              const prix = donnees.prix.find((p) => p.categorieId === c.id);
              return (
                <li key={c.id} className="rounded-bloc border-2 border-gris-200 p-s-8">
                  <h3 className="font-display text-display-s">{c.nom}</h3>
                  {prix?.montantFcfa && (
                    <p className="mt-s-3 font-bold text-rose-600">
                      {prix.nom} · {prix.montantFcfa.toLocaleString('fr-FR').replace(/\s/g, ' ')}
                      {' '}FCFA
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* ENTREPRISE GOULI-CO */}
      <section className="conteneur pb-s-16 md:pb-s-24">
        <p className="surtitre text-rose-600">Le porteur</p>
        <h2 className="mt-s-3 font-display text-display-m">ENTREPRISE GOULI-CO</h2>
        <div className="mt-s-6 grid gap-s-8 md:grid-cols-2">
          <div className="mesure space-y-s-4 text-corps-l text-encre2">
            <p>
              ENTREPRISE GOULI-CO est une société ivoirienne de marketing opérationnel et de services :
              communication, évènementiel, distribution, arts. Sa mission : «&nbsp;grandir nous et nos
              partenaires en pensant au bien-être des communautés&nbsp;».
            </p>
            <p>
              Splendide Compétition est la première activité du Programme Splendide, dédié à
              l’autonomisation économique des femmes en Côte d’Ivoire. Le projet a été finaliste du
              concours IMPACT JEUNE du Conseil national des jeunes de Côte d’Ivoire.
            </p>
          </div>

          <dl className="space-y-s-5 rounded-bloc bg-gris-50 p-s-6">
            <div>
              <dt className="surtitre text-gris-600">Cofondateurs</dt>
              <dd className="mt-s-2">Djedje Bagnon Wilfried</dd>
              <dd>Gouli Lou Djero Armel-Nadège épouse Djedje</dd>
            </div>
            <div>
              <dt className="surtitre text-gris-600">Bureaux</dt>
              {CONTACT.bureaux.map((b) => (
                <dd key={b.ville} className="mt-s-2">
                  <span className="font-bold">{b.ville}</span> — {b.adresse}
                </dd>
              ))}
            </div>
            <div>
              <dt className="surtitre text-gris-600">En savoir plus</dt>
              <dd className="mt-s-2">
                <a href={CONTACT.siteGouliCo} className="font-bold text-rose-600 underline" rel="noreferrer">
                  goulico.ci
                </a>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="conteneur pb-s-20">
        <CtaDouble />
      </section>

      <p className="conteneur pb-s-16 text-petit text-gris-600">
        Envie d’en savoir plus sur l’édition en cours ?{' '}
        <Link
          href={donnees ? `/edition/${donnees.edition.annee}` : '/'}
          className="font-bold text-rose-600 underline"
        >
          Voir le programme
        </Link>
      </p>
    </>
  );
}
