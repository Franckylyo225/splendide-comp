/** Règle d'architecture (docs/ARCHITECTURE.md §1) : aucun appel à un service
 *  extérieur en dehors de src/lib/adapters/. Ce script échoue si un fetch vers
 *  une URL absolue, ou une importation de SDK tiers, apparaît ailleurs.
 *  Il garantit que le site continue de tourner en local sans aucun compte. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RACINE = join(process.cwd(), 'src');
const AUTORISE = join(RACINE, 'lib', 'adapters');

const MOTIFS: { regex: RegExp; libelle: string }[] = [
  { regex: /fetch\(\s*['"`]https?:\/\//, libelle: 'appel fetch vers une URL absolue' },
  { regex: /from\s+['"`](@upstash|resend|@aws-sdk|twilio|@supabase)/, libelle: 'import de SDK tiers' },
];

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    return /\.(ts|tsx)$/.test(chemin) ? [chemin] : [];
  });
}

const infractions: string[] = [];

for (const chemin of fichiers(RACINE)) {
  if (chemin.startsWith(AUTORISE)) continue;
  const contenu = readFileSync(chemin, 'utf8');
  contenu.split('\n').forEach((ligne, i) => {
    for (const { regex, libelle } of MOTIFS) {
      if (regex.test(ligne)) {
        infractions.push(`${relative(process.cwd(), chemin)}:${i + 1} — ${libelle}`);
      }
    }
  });
}

if (infractions.length > 0) {
  console.error('Appels externes hors de src/lib/adapters/ :\n' + infractions.map((l) => '  ' + l).join('\n'));
  process.exit(1);
}

console.log('Règle des adaptateurs respectée : aucun appel externe hors de src/lib/adapters/.');
