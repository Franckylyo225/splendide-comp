/** Options de connexion PostgreSQL, déduites de l'URL.
 *
 *  Le site parle à PostgreSQL en direct, avec le pilote `postgres`. Il n'y a
 *  **aucun SDK Supabase** dans le projet : Supabase est un PostgreSQL géré, et
 *  rien de plus pour nous. C'est ce qui permet de garder la base locale, les
 *  migrations écrites à la main et la règle des adaptateurs intactes — et de
 *  changer d'hébergeur en changeant une variable.
 *
 *  Deux réglages ne se devinent pas, et se paient cher s'ils manquent. */

/** Vrai si l'hôte n'est pas la machine locale : TLS obligatoire. */
export function estDistante(hote: string): boolean {
  return !['localhost', '127.0.0.1', '::1', ''].includes(hote);
}

/** Vrai si l'URL passe par un pool en **mode transaction**.
 *
 *  Un pool en mode transaction rend la connexion à chaque fin de transaction :
 *  une requête préparée posée par une transaction n'existe plus pour la
 *  suivante, et le pilote reçoit « prepared statement "s1" does not exist » —
 *  par intermittence, sous charge seulement. C'est-à-dire le soir de
 *  l'ouverture des votes, et pas une minute avant.
 *
 *  Chez Supabase, le port 6543 du pool est le mode transaction ; le 5432 du
 *  même hôte est le mode session, qui garde les requêtes préparées. */
function estPoolTransaction(url: URL): boolean {
  return url.port === '6543' || url.searchParams.get('pgbouncer') === 'true';
}

export type OptionsConnexion = {
  max: number;
  ssl?: 'require';
  prepare?: boolean;
};

export function optionsConnexion(
  chaine: string,
  { max = 5 }: { max?: number } = {},
): OptionsConnexion {
  let url: URL;
  try {
    url = new URL(chaine);
  } catch {
    // Chaîne non analysable : on ne devine rien, le pilote dira pourquoi.
    return { max };
  }

  const options: OptionsConnexion = { max };
  if (estDistante(url.hostname)) options.ssl = 'require';
  if (estPoolTransaction(url)) options.prepare = false;
  return options;
}

/** Vrai si cette chaîne désigne une base ailleurs que sur la machine locale.
 *  `src/lib/env.ts` s'en sert pour distinguer un vrai déploiement d'une simple
 *  compilation de vérification : `includes('localhost')` laissait passer
 *  `127.0.0.1`, et ne gardait donc rien. */
export function baseDistante(chaine: string): boolean {
  try {
    return estDistante(new URL(chaine).hostname);
  } catch {
    return false;
  }
}
