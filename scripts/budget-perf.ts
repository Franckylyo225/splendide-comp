/** Budget de performance, mesuré sur la sortie réelle de `next build`.
 *  Les tailles sont les octets transférés (gzip), pas les octets sur disque.
 *  Le script échoue si une route dépasse son budget : c'est la règle, pas un rappel.
 *
 *  Référence mesurée le 8 novembre 2026 sur Next 15.5.29 + React 19.1 :
 *  le socle du cadre (React, routeur, hydratation) pèse 102 ko gzip à lui seul.
 *  Voir docs/ARCHITECTURE.md §9. */
import { gzipSync } from 'node:zlib';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const NEXT = join(process.cwd(), '.next');

/** Budgets en kilo-octets gzip. `js` inclut le socle du cadre. */
const BUDGETS: { route: string; js: number; css: number }[] = [
  { route: '/vote/[slug]', js: 125, css: 20 },
  { route: '/edition/[annee]/finalistes', js: 125, css: 20 },
  { route: '/', js: 135, css: 25 },
  { route: '*', js: 160, css: 30 }, // toute autre route publique
];

function budgetDe(route: string) {
  return BUDGETS.find((b) => b.route === route) ?? BUDGETS.find((b) => b.route === '*')!;
}

function ko(octets: number): number {
  return Math.round((octets / 1024) * 10) / 10;
}

function tailleGzip(fichier: string): number {
  const chemin = join(NEXT, fichier);
  if (!existsSync(chemin)) return 0;
  return gzipSync(readFileSync(chemin), { level: 9 }).length;
}

const manifeste = join(NEXT, 'app-build-manifest.json');
if (!existsSync(manifeste)) {
  console.error('Lancez `pnpm build` avant `pnpm budget`.');
  process.exit(1);
}

const pages: Record<string, string[]> = JSON.parse(readFileSync(manifeste, 'utf8')).pages;

const lignes: { route: string; js: number; css: number; verdict: string }[] = [];
let echec = false;

for (const [page, fichiers] of Object.entries(pages)) {
  // Les pages de développement et les routes internes ne sont pas budgétées.
  if (page.startsWith('/_') || page === '/socle/page') continue;
  if (page.endsWith('/layout') || page === '/layout') continue; // gabarits, pas des routes
  const route = page.replace(/\/page$/, '') || '/';

  const js = fichiers.filter((f) => f.endsWith('.js')).reduce((t, f) => t + tailleGzip(f), 0);
  const css = fichiers.filter((f) => f.endsWith('.css')).reduce((t, f) => t + tailleGzip(f), 0);

  const b = budgetDe(route);
  const depasseJs = ko(js) > b.js;
  const depasseCss = ko(css) > b.css;
  if (depasseJs || depasseCss) echec = true;

  lignes.push({
    route,
    js: ko(js),
    css: ko(css),
    verdict: depasseJs
      ? `JS ${ko(js)} ko > ${b.js} ko`
      : depasseCss
        ? `CSS ${ko(css)} ko > ${b.css} ko`
        : `dans le budget (${b.js} / ${b.css} ko)`,
  });
}

const largeur = Math.max(...lignes.map((l) => l.route.length), 10);
console.log('Budget de performance — octets transférés (gzip)\n');
for (const l of lignes.sort((a, b) => b.js - a.js)) {
  const marque = l.verdict.startsWith('dans') ? '  ' : '✗ ';
  console.log(`${marque}${l.route.padEnd(largeur)}  JS ${String(l.js).padStart(6)} ko   CSS ${String(l.css).padStart(5)} ko   ${l.verdict}`);
}

if (echec) {
  console.error('\nBudget dépassé. Réduisez le JavaScript client de la route en cause.');
  process.exit(1);
}
console.log('\nToutes les routes sont dans leur budget.');
