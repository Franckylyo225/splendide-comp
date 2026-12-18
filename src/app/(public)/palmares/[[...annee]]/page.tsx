import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { dateLongue } from '@/lib/format/date';
import { formatFcfa } from '@/lib/format/money';
import { editionsPubliees, palmaresDeLAnnee } from '@/modules/palmares/requetes';
import { PageHero } from '@/ui/components/PageHero';
import { PhotoCandidate } from '@/ui/components/PhotoCandidate';

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ annee?: string[] }>;
}): Promise<Metadata> {
  const { annee } = await params;
  const an = annee?.[0];
  return {
    title: an ? `Palmarès ${an}` : 'Palmarès',
    description:
      'Les lauréates de Splendide Compétition, leurs prix et leurs récompenses, édition par édition.',
  };
}

export default async function PagePalmares({ params }: { params: Promise<{ annee?: string[] }> }) {
  const { annee } = await params;
  const editions = await editionsPubliees();
  if (editions.length === 0) notFound();

  // Par défaut : la dernière édition dont les résultats sont publiés.
  const defaut = editions.find((e) => e.resultatsPublies) ?? editions[0];
  const demandee = annee?.[0] ? Number(annee[0]) : defaut.annee;
  if (annee?.[0] && !editions.some((e) => e.annee === demandee)) notFound();

  const donnees = await palmaresDeLAnnee(demandee);
  if (!donnees) notFound();

  const { edition, palmares } = donnees;
  const principaux = palmares.filter((l) => l.montantFcfa !== null && l.montantFcfa >= 500_000);
  const autres = palmares.filter((l) => !principaux.includes(l));

  // L'accent du bandeau reprend le plus gros prix réellement enregistré,
  // plutôt qu'un montant écrit en dur.
  const plusGrosPrix = Math.max(0, ...palmares.map((l) => l.montantFcfa ?? 0));

  return (
    <>
      <PageHero
        surtitre="Palmarès"
        titre="Elles ont gagné"
        accent={plusGrosPrix > 0 ? `${formatFcfa(plusGrosPrix)} chacune` : undefined}
        sousTitre="Des prix réels, remis devant tout le monde. Voici les lauréates, édition par édition."
        filAriane={[{ libelle: 'Palmarès' }]}
        hauteur="moyenne"
        photoUrl="/pages/ceremonie-certificats.webp"
        photoAttendue="Les lauréates 2025 sur scène avec leur chèque, toge noire et écharpe rose."
      />

      <div className="conteneur py-s-12 md:py-s-16">
      {editions.length > 1 && (
        <nav aria-label="Choisir une édition">
          <ul className="flex flex-wrap gap-s-2 rounded-pilule bg-gris-50 p-s-1">
            {editions.map((e) => (
              <li key={e.annee}>
                <Link
                  href={`/palmares/${e.annee}`}
                  aria-current={e.annee === demandee ? 'true' : undefined}
                  className={`inline-flex min-h-cible-candidate items-center rounded-pilule px-s-6 font-bold ${
                    e.annee === demandee ? 'bg-noir text-white' : 'text-noir hover:bg-white'
                  }`}
                >
                  {e.annee}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {palmares.length === 0 ? (
        <div className="mt-s-8 rounded-bloc border-2 border-gris-200 p-s-10 text-center">
          <p className="text-corps-l">
            Les résultats de l’édition {edition.annee} ne sont pas encore proclamés.
          </p>
          <p className="mt-s-2 text-gris-600">
            {edition.dateCeremonie
              ? `Rendez-vous le ${dateLongue(new Date(edition.dateCeremonie), { annee: true })}.`
              : 'La date de la cérémonie sera annoncée prochainement.'}
          </p>
        </div>
      ) : (
        <>
          <ul className="mt-s-8 grid gap-s-6 md:grid-cols-3">
            {principaux.map((l) => (
              <li
                key={`${l.prixId}-${l.slug}`}
                className="overflow-hidden rounded-bloc border-2 border-gris-200"
              >
                <div className="relative aspect-[4/5]">
                  <PhotoCandidate
                    photoUrl={l.photoUrl}
                    alt={`${l.prenom} ${l.nom}`}
                    numero={l.numero}
                    tailles="(max-width: 768px) 90vw, 360px"
                  />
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
                  {l.categorie && <p className="mt-s-1 text-petit text-gris-600">{l.categorie}</p>}
                  {l.activite && <p className="mt-s-3">{l.activite}</p>}
                  {/* Niveau d'études et chiffre d'affaires n'apparaissent qu'avec
                      le consentement écrit de la lauréate (brief §14.3). */}
                  {l.niveauEtudes && <p className="mt-s-2 text-petit">{l.niveauEtudes}</p>}
                  {l.caRetenu !== null && (
                    <p className="mt-s-2 text-petit text-gris-600">
                      Chiffre d’affaires évalué : {formatFcfa(l.caRetenu)}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {autres.length > 0 && (
            <section className="mt-s-12">
              <h2 className="font-display text-display-s">Les autres récompenses</h2>
              <ul className="mt-s-5 divide-y divide-gris-200 border-y border-gris-200">
                {autres.map((l) => (
                  <li
                    key={`${l.prixId}-${l.slug}`}
                    className="flex flex-wrap items-baseline justify-between gap-s-3 py-s-4"
                  >
                    <span>
                      <span className="block font-bold">{l.prix}</span>
                      <span className="block text-petit text-gris-600">
                        {l.prenom} {l.nom}
                      </span>
                    </span>
                    {l.montantFcfa !== null && (
                      <span className="font-display text-titre-m">{formatFcfa(l.montantFcfa)}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="mt-s-10 text-petit text-gris-600">
            Le classement combine la note du jury, le vote du public et le chiffre d’affaires
            réalisé en compétition.{' '}
            <Link href={`/edition/${edition.annee}#classement`} className="font-bold text-rose-600 underline">
              Voir la méthode
            </Link>
          </p>
        </>
      )}
      </div>
    </>
  );
}
