/** Toutes les dates du concours sont raisonnées au fuseau d'Abidjan (UTC+0, sans
 *  heure d'été). C'est ce fuseau qui définit le « jour de vote » : la règle
 *  « 1 vote par catégorie et par jour » s'applique sur le jour calendaire ivoirien,
 *  quel que soit le pays du votant (brief §6.2). */

export const FUSEAU = 'Africa/Abidjan';

/** Jour calendaire ivoirien au format AAAA-MM-JJ : la clé d'unicité du vote. */
export function jourDeVote(instant: Date = new Date()): string {
  return new Intl.DateTimeFormat('fr-CA', {
    timeZone: FUSEAU,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

/** « samedi 12 décembre » — forme utilisée dans les textes publics. */
export function dateLongue(instant: Date, options?: { annee?: boolean }): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: FUSEAU,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(options?.annee ? { year: 'numeric' } : {}),
  }).format(instant);
}

/** « 20 janvier 2027 à 00 h 00 » — forme utilisée dans le règlement et les clôtures. */
export function dateHeure(instant: Date): string {
  const d = new Intl.DateTimeFormat('fr-FR', {
    timeZone: FUSEAU,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(instant);
  const h = new Intl.DateTimeFormat('fr-FR', {
    timeZone: FUSEAU,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(instant);
  return `${d} à ${h.replace(':', ' h ')}`;
}

/** Minuit au fuseau d'Abidjan du lendemain : « tu pourras voter de nouveau demain ». */
export function prochainMinuitAbidjan(instant: Date = new Date()): Date {
  const jour = jourDeVote(instant);
  const [a, m, j] = jour.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j + 1, 0, 0, 0));
}
