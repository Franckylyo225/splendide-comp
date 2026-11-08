/** Normalisation et contrôle des numéros de téléphone.
 *
 *  Le numéro est la pièce centrale du vote : c'est lui qui porte l'unicité. Il est
 *  normalisé en E.164 à la saisie, contrôlé contre la liste d'indicatifs autorisés
 *  de l'édition, puis stocké uniquement sous forme hachée (brief §6.1, §14.2).
 */

/** Indicatifs de la diaspora ouverts par défaut (brief V3). Modifiable par édition
 *  dans `regles_de_vote.indicatifs_autorises`. */
export const INDICATIFS_DEFAUT = [
  '225', // Côte d'Ivoire
  '33', // France
  '1', // États-Unis et Canada
  '39', // Italie
  '34', // Espagne
  '32', // Belgique
  '49', // Allemagne
  '44', // Royaume-Uni
  '212', // Maroc
  '226', // Burkina Faso
  '223', // Mali
  '221', // Sénégal
  '233', // Ghana
];

/** Préfixes mobiles ivoiriens, numérotation à 10 chiffres.
 *  `[À VALIDER]` La liste doit être confirmée auprès de l'ARTCI avant l'ouverture
 *  des votes : un préfixe oublié exclurait des votantes légitimes. */
export const PREFIXES_MOBILES_CI = ['01', '05', '07'];

export type NumeroNormalise = {
  e164: string;
  indicatif: string;
  national: string;
  quatreDerniers: string;
};

export type ErreurNumero =
  | 'vide'
  | 'caracteres_invalides'
  | 'trop_court'
  | 'trop_long'
  | 'indicatif_inconnu'
  | 'longueur_ci_invalide'
  | 'pas_un_mobile_ci';

export type ResultatNumero =
  | { ok: true; numero: NumeroNormalise }
  | { ok: false; erreur: ErreurNumero };

/** Transforme une saisie libre en numéro E.164.
 *  Accepte « 07 07 12 34 56 », « +225 0707123456 », « 00225 0707123456 ». */
export function normaliserNumero(
  saisie: string,
  indicatifParDefaut = '225',
  indicatifsAutorises: readonly string[] = INDICATIFS_DEFAUT,
): ResultatNumero {
  const brut = (saisie ?? '').trim();
  if (brut === '') return { ok: false, erreur: 'vide' };
  if (/[^0-9+\s().-]/.test(brut)) return { ok: false, erreur: 'caracteres_invalides' };

  let chiffres = brut.replace(/[^\d+]/g, '');

  if (chiffres.startsWith('00')) chiffres = '+' + chiffres.slice(2);

  let indicatif: string;
  let national: string;

  if (chiffres.startsWith('+')) {
    const sansPlus = chiffres.slice(1);
    // L'indicatif le plus long qui correspond gagne : +1 ne doit pas capter +212.
    const trouve = [...indicatifsAutorises]
      .sort((a, b) => b.length - a.length)
      .find((i) => sansPlus.startsWith(i));
    if (!trouve) return { ok: false, erreur: 'indicatif_inconnu' };
    indicatif = trouve;
    national = sansPlus.slice(trouve.length);
  } else {
    indicatif = indicatifParDefaut;
    national = chiffres;
  }

  if (national.length < 6) return { ok: false, erreur: 'trop_court' };
  if (national.length > 12) return { ok: false, erreur: 'trop_long' };

  if (indicatif === '225') {
    if (national.length !== 10) return { ok: false, erreur: 'longueur_ci_invalide' };
    if (!PREFIXES_MOBILES_CI.includes(national.slice(0, 2))) {
      return { ok: false, erreur: 'pas_un_mobile_ci' };
    }
  }

  return {
    ok: true,
    numero: {
      e164: `+${indicatif}${national}`,
      indicatif,
      national,
      quatreDerniers: national.slice(-4),
    },
  };
}

/** Message affiché au votant pour chaque erreur (brief §6.5 et §11.2). */
export const MESSAGES_NUMERO: Record<ErreurNumero, string> = {
  vide: 'Entre ton numéro de téléphone.',
  caracteres_invalides: 'Ce numéro ne contient que des chiffres.',
  trop_court: 'Ce numéro ne semble pas complet.',
  trop_long: 'Ce numéro comporte trop de chiffres.',
  indicatif_inconnu:
    'Les votes sont ouverts aux numéros de Côte d’Ivoire et de la diaspora. Voir le règlement.',
  longueur_ci_invalide: 'Un numéro ivoirien compte 10 chiffres, par exemple 07 07 12 34 56.',
  pas_un_mobile_ci: 'Entre un numéro mobile : on t’envoie le code sur WhatsApp ou par SMS.',
};

/** Affichage lisible d'un numéro ivoirien : « 07 07 12 34 56 ». */
export function formaterNumeroCi(national: string): string {
  return national.replace(/(\d{2})(?=\d)/g, '$1 ').trim();
}
