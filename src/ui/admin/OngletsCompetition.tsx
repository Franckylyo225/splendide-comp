import { Onglets } from './Onglets';

/** Les quatre onglets d'une compétition.
 *
 *  Posés par **chaque page**, et non par le gabarit : un gabarit serveur ne
 *  connaît pas l'adresse courante, et un composant client qui lirait
 *  `usePathname()` priverait d'`aria-current` les visiteurs sans JavaScript.
 *  Chaque page sait quel onglet elle est : c'est l'information la moins chère
 *  du monde, autant s'en servir. */
export function OngletsCompetition({
  annee,
  actif,
}: {
  annee: number;
  actif: 'finalistes' | 'votes' | 'resultats' | 'configuration';
}) {
  const base = `/admin/competition/${annee}`;
  return (
    <Onglets
      actif={actif}
      etiquette="Sections de la compétition"
      onglets={[
        { cle: 'finalistes', libelle: 'Finalistes', href: `${base}/finalistes` },
        { cle: 'votes', libelle: 'Votes', href: `${base}/votes` },
        { cle: 'resultats', libelle: 'Résultats', href: `${base}/resultats` },
        { cle: 'configuration', libelle: 'Configuration', href: `${base}/configuration` },
      ]}
    />
  );
}
