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

const NEXT = join(process.cwd(), process.env.NEXT_DIST_DIR ?? '.next');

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
  console.error('Lancez `pnpm build` avant de mesurer, ou simplement `pnpm budget`.');
  process.exit(1);
}

/** Un serveur de développement écrase .next avec des lots non minifiés, dix fois
 *  plus gros : les mesurer n'aurait aucun sens. On exige un build de production. */
if (existsSync(join(NEXT, 'static', 'development')) || !existsSync(join(NEXT, 'BUILD_ID'))) {
  console.error(
    'Le dossier .next contient un build de développement. Relancez `pnpm build` ' +
      '(ou simplement `pnpm budget`, qui construit avant de mesurer).',
  );
  process.exit(1);
}

const pages: Record<string, string[]> = JSON.parse(readFileSync(manifeste, 'utf8')).pages;

const lignes: { route: string; js: number; css: number; verdict: string }[] = [];
let echec = false;

/** Le premier chargement d'une route, c'est sa page plus tous les gabarits
 *  qui l'enveloppent : c'est là que vivent le CSS global et les polices. */
function fichiersDuPremierChargement(page: string): string[] {
  const segments = page.replace(/\/page$/, '').split('/').filter(Boolean);
  const cles = ['/layout'];
  for (let i = 0; i < segments.length; i++) {
    cles.push('/' + segments.slice(0, i + 1).join('/') + '/layout');
  }
  cles.push(page);
  const vus = new Set<string>();
  for (const cle of cles) for (const f of pages[cle] ?? []) vus.add(f);
  return [...vus];
}

for (const page of Object.keys(pages)) {
  // Les pages de développement et les routes internes ne sont pas budgétées.
  if (page.startsWith('/_') || page === '/socle/page') continue;
  if (page.endsWith('/layout')) continue; // gabarit, pas une route
  // Les gestionnaires de route et les images générées ne transfèrent pas de
  // JavaScript au navigateur : les budgéter n'a pas de sens.
  if (page.endsWith('/route') || page.includes('opengraph-image')) continue;
  // Les groupes de routes — (public), (legal) — ne sont pas des segments d'URL.
  const route = page.replace(/\/page$/, '').replace(/\/\([^)]+\)/g, '') || '/';

  const fichiers = fichiersDuPremierChargement(page);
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
