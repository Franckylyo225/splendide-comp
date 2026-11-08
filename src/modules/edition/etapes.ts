/** État de la frise des étapes.
 *
 *  La phase de l'édition (`editions.phase_courante`) décrit où en est le site ;
 *  les étapes (`phases`) décrivent où en est la compétition. Les deux ne se
 *  recouvrent pas exactement : cette fonction fait la correspondance, et c'est
 *  elle qui décide quelle étape s'affiche « en cours » (brief §5.3). */

export type CodeEtape =
  | 'inscription'
  | 'journees_splendide'
  | 'qualification'
  | 'prospection'
  | 'demi_finale'
  | 'finale_digitale'
  | 'ceremonie';

export type Etape = {
  code: CodeEtape;
  nom: string;
  description: string | null;
  dureeAffichee: string | null;
  dateDebut: string | null;
  dateFin: string | null;
  estActive: boolean;
  ordre: number;
};

export type EtatEtape = 'terminee' | 'en_cours' | 'a_venir';

const CORRESPONDANCE: Record<string, CodeEtape | null> = {
  hors_saison: null,
  inscriptions_ouvertes: 'inscription',
  competition_en_cours: 'qualification',
  votes_ouverts: 'finale_digitale',
  votes_clos: 'finale_digitale',
  resultats: 'ceremonie',
};

/** L'étape mise en avant. En pleine compétition, les dates sont plus précises
 *  que la phase : si une étape a commencé et n'est pas finie, c'est elle. */
export function etapeCourante(
  etapes: Etape[],
  phaseEdition: string,
  maintenant: Date = new Date(),
): CodeEtape | null {
  const actives = etapes.filter((e) => e.estActive).sort((a, b) => a.ordre - b.ordre);
  if (actives.length === 0) return null;

  if (phaseEdition === 'competition_en_cours') {
    const parLesDates = actives.find(
      (e) =>
        e.dateDebut &&
        new Date(e.dateDebut) <= maintenant &&
        (!e.dateFin || new Date(e.dateFin) >= maintenant),
    );
    if (parLesDates) return parLesDates.code;
  }

  const attendue = CORRESPONDANCE[phaseEdition] ?? null;
  if (!attendue) return null;
  // L'étape correspondante peut être désactivée pour cette édition : on prend
  // alors la première étape active qui la suit.
  if (actives.some((e) => e.code === attendue)) return attendue;

  const ordreAttendu = etapes.find((e) => e.code === attendue)?.ordre ?? 0;
  return actives.find((e) => e.ordre >= ordreAttendu)?.code ?? null;
}

/** État de chaque étape, dans l'ordre d'affichage. */
export function frise(
  etapes: Etape[],
  phaseEdition: string,
  maintenant: Date = new Date(),
): (Etape & { etat: EtatEtape })[] {
  const actives = etapes.filter((e) => e.estActive).sort((a, b) => a.ordre - b.ordre);
  const courante = etapeCourante(etapes, phaseEdition, maintenant);
  const indexCourant = courante ? actives.findIndex((e) => e.code === courante) : -1;

  return actives.map((e, i) => ({
    ...e,
    etat:
      indexCourant === -1
        ? 'a_venir'
        : i < indexCourant
          ? 'terminee'
          : i === indexCourant
            ? 'en_cours'
            : 'a_venir',
  }));
}
