/**
 * Le vrai message d'une erreur PostgreSQL remontée par Drizzle n'est pas dans
 * `e.message` mais dans `e.cause` — et le nom de la contrainte violée vit encore
 * ailleurs, sur `constraint_name`. On remonte donc la chaîne des causes et on
 * rassemble tout ce qui permet de reconnaître un déclencheur ou un index.
 *
 * Sert à distinguer « déjà voté » (index `votes_unicite`) d'une vraie panne,
 * sans réimplémenter en TypeScript une règle que la base porte déjà.
 */
export function detailSql(e: unknown): string {
  const morceaux: string[] = [];
  let courant: unknown = e;
  for (let i = 0; i < 5 && courant; i++) {
    if (courant instanceof Error) {
      morceaux.push(courant.message);
      const avec = courant as Error & { constraint_name?: string; detail?: string };
      if (avec.constraint_name) morceaux.push(avec.constraint_name);
      if (avec.detail) morceaux.push(avec.detail);
      courant = courant.cause;
    } else {
      morceaux.push(String(courant));
      break;
    }
  }
  return morceaux.join(' | ');
}
