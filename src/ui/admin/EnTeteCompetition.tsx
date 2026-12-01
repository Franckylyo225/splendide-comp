import { Onglets, type Onglet } from './Onglets';

export type SectionCompetition = 'editions' | 'candidates' | 'votes' | 'jury' | 'resultats';

/** Les cinq écrans qui pilotent une édition, dans l'ordre où on les traverse :
 *  on règle l'édition, on inscrit les candidates, on suit les votes, on relance
 *  le jury, on publie les résultats. */
const SECTIONS: { cle: SectionCompetition; libelle: string }[] = [
  { cle: 'editions', libelle: 'Éditions' },
  { cle: 'candidates', libelle: 'Candidates' },
  { cle: 'votes', libelle: 'Votes' },
  { cle: 'jury', libelle: 'Jury' },
  { cle: 'resultats', libelle: 'Résultats' },
];

const ONGLETS: Onglet[] = SECTIONS.map((s) => ({
  ...s,
  href: `/admin/competition/${s.cle}`,
}));

/** En-tête commun aux écrans de la compétition : le nom du groupe, puis ses
 *  onglets. Chaque section garde son propre titre en dessous — c'est elle qui
 *  sait ce qu'elle a à annoncer, et un seul `h1` par écran. */
export function EnTeteCompetition({ actif }: { actif: SectionCompetition }) {
  return (
    <div className="mb-s-6">
      <p className="surtitre text-gris-600">Compétition</p>
      <Onglets actif={actif} onglets={ONGLETS} etiquette="Sections de la compétition" />
    </div>
  );
}
