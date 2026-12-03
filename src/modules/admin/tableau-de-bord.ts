import { sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';

/** Ce qui reste du tableau de bord d'avant : les garde-fous à rallumer et les
 *  demandes en attente. Les indicateurs de vote vivent maintenant dans
 *  `competitions.ts`, auprès de l'écran qui les montre. */

export async function demandesNonTraitees() {
  const [l] = await db.execute<{ n: number }>(
    raw`select count(*)::int as n from demandes where etat = 'nouveau'`,
  );
  return Number(l?.n ?? 0);
}

/** Garde-fous désactivés pour la recette. Tant qu'il en reste un, l'accueil du
 *  back-office l'affiche : on ne doit pas découvrir le soir de l'ouverture que
 *  le vote n'est pas protégé.
 *
 *  Le captcha y figure tant qu'il n'est pas branché. C'est aujourd'hui le seul
 *  rempart manquant du vote : sans lui, un client qui n'envoie pas de cookie
 *  obtient un appareil neuf à chaque requête, et seul le plafond par IP le
 *  freine. */
export async function gardeFousDesactives(): Promise<string[]> {
  const comptes = await db.execute<{ email: string }>(raw`
    select email from utilisateurs
    where desactive_le is null and deux_facteurs_actif = false
    order by email`);

  const manques: string[] = [];

  if (process.env.CAPTCHA !== 'turnstile') {
    manques.push(
      'Le vote n’est protégé par aucun captcha. Ce n’est pas bloquant — un vote ' +
        'exige déjà un appareil reconnu, donc un script doit conserver son cookie ' +
        'et retombe sous la règle « une voix par appareil et par jour » — mais le ' +
        'captcha reste la protection qui manque contre les fermes de clics.',
    );
  }

  if (comptes.length > 0) {
    manques.push(
      `${comptes.length} compte(s) sans second facteur : ${comptes.map((c) => c.email).join(', ')}.`,
    );
  }

  return manques;
}
