/** Fuseau et typographie monétaire du projet.
 *  Règle du brief §11.4 : les montants s'écrivent en entier, avec des espaces
 *  insécables, suivis de FCFA — « 1 000 000 FCFA », jamais « 1M FCFA ». */

const INSECABLE = ' ';

/** Formate un montant en francs CFA. */
export function formatFcfa(montant: number, options?: { unite?: boolean }): string {
  const unite = options?.unite ?? true;
  const groupes = Math.round(montant)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, INSECABLE);
  return unite ? `${groupes}${INSECABLE}FCFA` : groupes;
}

/** Forme abrégée réservée aux blocs de chiffres clés : « 5,5 M FCFA ».
 *  À n'utiliser que là où le design l'exige, jamais dans un prix ou un règlement. */
export function formatFcfaCompact(montant: number): string {
  if (montant >= 1_000_000) {
    const millions = montant / 1_000_000;
    const texte = millions
      .toFixed(millions < 10 && montant % 1_000_000 !== 0 ? 1 : 0)
      .replace('.', ',');
    return `${texte}${INSECABLE}M${INSECABLE}FCFA`;
  }
  if (montant >= 1000) {
    return `${Math.round(montant / 1000)}${INSECABLE}k${INSECABLE}FCFA`;
  }
  return formatFcfa(montant);
}
