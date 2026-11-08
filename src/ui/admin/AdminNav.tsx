import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';

export type EntreeAdmin =
  | 'tableau'
  | 'editions'
  | 'candidates'
  | 'votes'
  | 'jury'
  | 'resultats'
  | 'partenaires'
  | 'contenus'
  | 'demandes'
  | 'journal';

const PHASES: Record<string, string> = {
  hors_saison: 'Hors saison',
  inscriptions_ouvertes: 'Inscriptions ouvertes',
  competition_en_cours: 'Compétition en cours',
  votes_ouverts: 'Votes ouverts',
  votes_clos: 'Votes clos',
  resultats: 'Résultats',
};

const ROLE: Record<string, string> = {
  super_admin: 'Super-admin',
  editeur: 'Éditeur de contenus',
  moderateur: 'Modérateur des votes',
};

type Props = {
  active: EntreeAdmin;
  edition: { annee: number; regionHonneur: string | null; phase: string };
  utilisateur: { nom: string; role: string };
  compteurs?: { votes?: number; demandes?: number };
  /** Écrans encore à construire : signalés, plutôt que masqués ou en 404. */
  aVenir?: EntreeAdmin[];
};

export function AdminNav({ active, edition, utilisateur, compteurs = {}, aVenir = [] }: Props) {
  const entrees: { cle: EntreeAdmin; libelle: string; href: string; badge?: number }[] = [
    { cle: 'tableau', libelle: 'Tableau de bord', href: '/admin' },
    { cle: 'editions', libelle: 'Éditions', href: '/admin/editions' },
    { cle: 'candidates', libelle: 'Candidates', href: '/admin/candidates' },
    { cle: 'votes', libelle: 'Votes', href: '/admin/votes', badge: compteurs.votes },
    { cle: 'jury', libelle: 'Jury', href: '/admin/jury' },
    { cle: 'resultats', libelle: 'Résultats', href: '/admin/resultats' },
    { cle: 'partenaires', libelle: 'Partenaires', href: '/admin/partenaires' },
    { cle: 'contenus', libelle: 'Contenus', href: '/admin/contenus' },
    { cle: 'demandes', libelle: 'Demandes', href: '/admin/demandes', badge: compteurs.demandes },
    { cle: 'journal', libelle: 'Journal d’audit', href: '/admin/journal' },
  ];

  return (
    <nav
      aria-label="Navigation du back-office"
      className="flex w-full shrink-0 flex-col bg-nuit-900 text-white md:sticky md:top-0 md:h-screen md:w-[248px]"
    >
      <div className="border-b border-nuit-700 p-s-5">
        <Link href="/admin" className="flex items-center gap-s-3">
          <Image
            src="/logos/splendide-wordmark-blanc.png"
            alt="Splendide Compétition"
            width={240}
            height={88}
            className="h-7 w-auto"
          />
        </Link>
        <p className="surtitre mt-s-4 text-gris-500">Back-office</p>
        <p className="mt-s-1 font-bold">
          Édition {edition.annee}
          {edition.regionHonneur ? ` · ${edition.regionHonneur}` : ''}
        </p>
        <p className="mt-s-2 inline-flex rounded-pilule bg-rose-500 px-s-3 py-s-1 text-micro font-bold uppercase tracking-wide">
          {PHASES[edition.phase] ?? edition.phase}
        </p>
      </div>

      <ul className="flex-1 overflow-y-auto p-s-3">
        {entrees.map((e) => {
          const futur = aVenir.includes(e.cle);
          return (
            <li key={e.cle}>
              <Link
                href={futur ? '/admin' : e.href}
                aria-current={active === e.cle ? 'page' : undefined}
                aria-disabled={futur || undefined}
                className={clsx(
                  'flex min-h-cible items-center justify-between gap-s-3 rounded-champ px-s-4 font-bold',
                  active === e.cle
                    ? 'bg-rose-500 text-white'
                    : futur
                      ? 'cursor-not-allowed text-gris-500'
                      : 'text-gris-300 hover:bg-nuit-800 hover:text-white',
                )}
              >
                <span>
                  {e.libelle}
                  {futur && <span className="ml-s-2 text-micro font-normal">à venir</span>}
                </span>
                {e.badge ? (
                  <span className="rounded-pilule bg-white px-s-2 text-micro font-bold text-nuit-900">
                    {e.badge}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-nuit-700 p-s-5">
        <p className="font-bold">{utilisateur.nom}</p>
        <p className="text-petit text-gris-500">{ROLE[utilisateur.role] ?? utilisateur.role}</p>
        <form method="post" action="/admin/deconnexion" className="mt-s-3">
          <button
            type="submit"
            className="min-h-cible w-full rounded-pilule border border-nuit-600 px-s-4 font-bold hover:border-white"
          >
            Déconnexion
          </button>
        </form>
      </div>
    </nav>
  );
}

/** En-tête de page du back-office. */
export function TitreAdmin({
  titre,
  sousTitre,
  action,
}: {
  titre: string;
  sousTitre?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-s-4">
      <div>
        <h1 className="font-display text-display-s">{titre}</h1>
        {sousTitre && <p className="mt-s-2 text-petit text-gris-600">{sousTitre}</p>}
      </div>
      {action}
    </div>
  );
}
