import { chromium } from '@playwright/test';

const D = '/private/tmp/claude-501/s/603291544518/scratchpad/hero';
const nav = await chromium.launch();

for (const [nom, largeur, hauteur] of [
  ['360', 360, 780],
  ['390', 390, 844],
  ['768', 768, 1024],
]) {
  const p = await nav.newPage({ viewport: { width: largeur, height: hauteur } });
  await p.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 180000 });
  await p.waitForTimeout(1200);
  const hero = p.locator('section').first();
  const b = await hero.boundingBox();
  console.log(`${nom} px : bandeau ${Math.round(b.width)}×${Math.round(b.height)}`);
  await hero.screenshot({ path: `${D}/hero-${nom}.png` });
  // Ce qui tient dans le premier écran, sans faire défiler.
  await p.screenshot({ path: `${D}/pli-${nom}.png` });
  await p.close();
}
await nav.close();
