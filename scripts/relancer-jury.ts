/** Relance les jurés qui n'ont pas terminé leur notation.
 *
 *  À déclencher par une tâche planifiée à J-3 et J-1 de la date limite
 *  (brief §7.4). Le script est idempotent : il n'envoie qu'aux jurés dont la
 *  notation est incomplète et dont l'édition est encore ouverte.
 *
 *  Usage : pnpm tsx scripts/relancer-jury.ts [--jours 3] [--essai]
 */
import './charger-env';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { criteresJury, editions, jures, notes, participations } from '../src/db/schema';

const JOURS = Number(process.argv[process.argv.indexOf('--jours') + 1]) || 3;
const ESSAI = process.argv.includes('--essai');

async function main() {
  const url = process.env.DATABASE_URL_MIGRATION ?? process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL est requis.');
  const client = postgres(url, { max: 1, onnotice: () => {} });
  const db = drizzle(client);

  try {
    const [edition] = await db
      .select()
      .from(editions)
      .where(eq(editions.estPubliee, true))
      .orderBy(desc(editions.annee))
      .limit(1);
    if (!edition) {
      console.log('Aucune édition publiée.');
      return;
    }

    const criteres = await db
      .select({ id: criteresJury.id })
      .from(criteresJury)
      .where(eq(criteresJury.editionId, edition.id));

    const finalistes = await db
      .select({ id: participations.id })
      .from(participations)
      .where(
        and(eq(participations.editionId, edition.id), eq(participations.statut, 'finaliste')),
      );

    const attendues = criteres.length * finalistes.length;

    const lesJures = await db
      .select()
      .from(jures)
      .where(and(eq(jures.editionId, edition.id), isNull(jures.notationClotureeLe)));

    let relances = 0;
    for (const jure of lesJures) {
      const validees = (
        await db
          .select({ id: notes.id })
          .from(notes)
          .where(and(eq(notes.jureId, jure.id), eq(notes.etat, 'validee')))
      ).length;

      if (validees >= attendues) continue;

      const reste = Math.max(0, finalistes.length - Math.floor(validees / (criteres.length || 1)));
      console.log(
        `${ESSAI ? '[essai] ' : ''}Relance ${jure.email} — ${reste} finaliste(s) à noter, J-${JOURS}`,
      );

      if (!ESSAI) {
        // L'adaptateur de courriel est choisi par l'environnement : en local il
        // écrit dans .dev/mail, en production il envoie réellement.
        const { mailer } = await import('../src/lib/adapters');
        await mailer.envoyer({
          destinataire: jure.email,
          sujet: `Il vous reste ${reste} finaliste(s) à noter — Splendide Compétition`,
          html: `<p>Bonjour ${jure.nom},</p>
<p>Il vous reste <strong>${reste} finaliste(s)</strong> à noter pour l'édition ${edition.annee}.
La notation ferme dans ${JOURS} jour(s).</p>
<p>Demandez votre lien de connexion sur la page de l'espace jury.</p>`,
        });
      }
      relances++;
    }

    console.log(`${relances} relance(s) ${ESSAI ? 'simulée(s)' : 'envoyée(s)'}.`);
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
