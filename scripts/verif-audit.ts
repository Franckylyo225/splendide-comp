/** Vérifie la chaîne de hachage du journal d'audit.
 *  À lancer avant toute publication de résultats et après tout incident :
 *  une rupture signifie qu'une ligne a été modifiée ou supprimée hors de la
 *  fonction d'ajout. */
import './charger-env';
import postgres from 'postgres';
import { optionsConnexion } from '../src/db/connexion';

async function main() {
  const url = process.env.DATABASE_URL_MIGRATION ?? process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL est requis.');

  // Dire sur quelle base on travaille. Ce script préfère
  // `DATABASE_URL_MIGRATION` : sur un poste qui porte la base locale **et** la
  // base de production, on croit vérifier l'une et on vérifie l'autre — c'est
  // arrivé, et le décompte des lignes était le seul indice.
  try {
    const hote = new URL(url);
    console.log(`Base vérifiée : ${hote.hostname}${hote.pathname}`);
  } catch {
    console.log('Base vérifiée : adresse illisible');
  }

  const sql = postgres(url, optionsConnexion(url, { max: 1 }));
  try {
    const [v] = await sql`select * from verifier_chaine_audit()`;
    const lignes = Number(v.lignes_verifiees);
    const [racine] = await sql`select hash from journal_audit order by id desc limit 1`;

    if (v.premiere_rupture !== null) {
      console.error(
        `Chaîne rompue à la ligne ${v.premiere_rupture} (${lignes} lignes saines avant elle).\n` +
          'Le journal a été modifié hors de audit_append(). Ne publiez aucun résultat ' +
          'avant d’avoir établi ce qui s’est passé.',
      );
      process.exit(1);
    }

    console.log(`Journal d'audit intact : ${lignes} ligne(s) vérifiée(s).`);
    if (racine) console.log(`Racine actuelle : ${racine.hash}`);
    else console.log('Journal vide.');
  } finally {
    await sql.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
