import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postgres from 'postgres';

/** Outils des parcours de vote.
 *  Les tests parlent à la base de développement : ils créent leurs propres
 *  numéros, et nettoient derrière eux. Le code à usage unique se lit dans
 *  `.dev/otp.log`, écrit par l'adaptateur local. */

const JOURNAL_OTP = join(process.cwd(), '.dev', 'otp.log');

let sql: ReturnType<typeof postgres> | undefined;

export function base() {
  sql ??= postgres(
    process.env.DATABASE_URL_MIGRATION ?? process.env.DATABASE_URL ?? '',
    { max: 2, onnotice: () => {} },
  );
  return sql;
}

export async function fermerBase() {
  await sql?.end();
  sql = undefined;
}

/** Une adresse IP par test : la limitation de débit est réelle (5 demandes de
 *  code par heure et par connexion), et sans cela les tests se bloqueraient
 *  les uns les autres. C'est aussi plus fidèle : chaque votante a son réseau. */
export function ipUnique(): string {
  // Les adresses sont tronquées au /24 avant d'être comptées : il faut donc
  // que les trois premiers octets diffèrent d'un test à l'autre.
  const o = () => Math.floor(Math.random() * 256);
  return `10.${o()}.${o()}.5`;
}

/** Un numéro ivoirien unique par test, pour que les tests n'interfèrent pas. */
export function numeroUnique(): string {
  const n = String(Math.floor(Math.random() * 90_000_000) + 10_000_000);
  return `07${n}`;
}

export function hacher(e164: string): string {
  return createHmac('sha256', process.env.PHONE_HASH_SECRET ?? '').update(e164).digest('hex');
}

/** Dernier code envoyé à ce numéro, lu dans le journal de l'adaptateur local. */
export function dernierCode(numeroNational: string): string {
  const lignes = readFileSync(JOURNAL_OTP, 'utf8').trim().split('\n');
  const cible = `+225${numeroNational}`;
  for (let i = lignes.length - 1; i >= 0; i--) {
    if (lignes[i].includes(cible)) {
      const trouve = lignes[i].match(/code=(\d{6})/);
      if (trouve) return trouve[1];
    }
  }
  throw new Error(`Aucun code trouvé pour ${cible} dans .dev/otp.log`);
}

export async function supprimerVotant(numeroNational: string) {
  const hash = hacher(`+225${numeroNational}`);
  const sql = base();
  await sql`delete from votes where votant_id in (select id from votants where telephone_hash = ${hash})`;
  await sql`delete from otp_demandes where telephone_hash = ${hash}`;
  await sql`delete from votants where telephone_hash = ${hash}`;
}

/** Fait expirer le dernier code demandé pour ce numéro. */
export async function expirerCode(numeroNational: string) {
  const hash = hacher(`+225${numeroNational}`);
  await base()`
    update otp_demandes set expire_le = now() - interval '1 minute'
    where telephone_hash = ${hash} and valide_le is null`;
}

export async function changerPhase(annee: number, phase: string) {
  await base().unsafe(
    `update editions set phase_courante = '${phase}'::phase_edition where annee = ${annee}`,
  );
}

export async function slugsFinalistes(annee = 2026) {
  const lignes = await base()`
    select c.slug, cat.code as categorie
    from participations p
    join candidates c on c.id = p.candidate_id
    join categories cat on cat.id = p.categorie_id
    join editions e on e.id = p.edition_id
    where e.annee = ${annee} and p.statut = 'finaliste' and p.publiee_le is not null
    order by p.ordre_affichage`;
  return lignes as unknown as { slug: string; categorie: string }[];
}

export async function nombreDeVotes(numeroNational: string) {
  const hash = hacher(`+225${numeroNational}`);
  const [ligne] = await base()`
    select count(*)::int as n from votes v
    join votants t on t.id = v.votant_id
    where t.telephone_hash = ${hash} and v.etat = 'valide'`;
  return Number(ligne.n);
}

/** Lit et règle la vérification par code pour une édition. Les parcours du
 *  code doivent l'exiger, ceux de la recette simplifiée non : chacun pose son
 *  décor et le remet en place. */
export async function lireExigeOtp(annee = 2026): Promise<boolean> {
  const [l] = await base()`
    select r.exige_otp from regles_de_vote r
    join editions e on e.id = r.edition_id where e.annee = ${annee}`;
  return Boolean(l.exige_otp);
}

export async function reglerExigeOtp(valeur: boolean, annee = 2026) {
  await base()`
    update regles_de_vote set exige_otp = ${valeur}
    where edition_id = (select id from editions where annee = ${annee})`;
}

/** Les lectures sont mises en cache (CACHE_TTL=1 s en recette) et servies
 *  pendant leur régénération. Après un changement de réglage, il faut laisser
 *  l'entrée expirer, déclencher sa régénération, puis la laisser aboutir. */
export async function rechauffer(chemin: string) {
  const base = process.env.PW_BASE_URL ?? 'http://127.0.0.1:3010';
  // En développement, la régénération recompile : deux passes valent mieux
  // qu'une, et l'attente est franche.
  for (let i = 0; i < 2; i++) {
    await new Promise((r) => setTimeout(r, 1300));
    await fetch(base + chemin).catch(() => {});
    await new Promise((r) => setTimeout(r, 1500));
  }
}
