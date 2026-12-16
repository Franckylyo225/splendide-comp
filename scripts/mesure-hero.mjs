import { chromium } from '@playwright/test';
const nav = await chromium.launch();
const p = await nav.newPage({ viewport: { width: 360, height: 780 } });
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 180000 });
await p.waitForTimeout(800);

const reperes = [
  ['bande photo', 'section:first-of-type > div:first-child'],
  ['pastille', 'section:first-of-type p:has(> span.surtitre)'],
  ['titre h1', 'section:first-of-type h1'],
  ['phrase', 'section:first-of-type ul'],
  ['sous-titre', 'section:first-of-type p.mesure'],
  ['bouton Voter', 'section:first-of-type a[data-cta]'],
  ['compte à rebours', 'section:first-of-type div:has(> p.surtitre)'],
  ['jauges', 'section:first-of-type .bandeau-jauges'],
];
const haut = (await p.locator('section').first().boundingBox()).y;
for (const [nom, sel] of reperes) {
  const l = p.locator(sel).first();
  if ((await l.count()) === 0) { console.log(`${nom.padEnd(18)} absent`); continue; }
  const b = await l.boundingBox();
  if (!b) { console.log(`${nom.padEnd(18)} invisible`); continue; }
  const y = Math.round(b.y - haut);
  console.log(`${nom.padEnd(18)} y=${String(y).padStart(4)} h=${String(Math.round(b.height)).padStart(3)}  ${y + b.height <= 780 ? '' : '← sous le pli'}`);
}
await nav.close();
