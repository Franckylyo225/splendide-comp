/** Contraste réel du titre du bandeau, mesuré vue par vue.
 *
 *  Le titre est posé sur la photo : son contraste ne dépend donc pas d'une
 *  couleur de fond déclarée, mais de ce que le voile laisse passer de l'image
 *  affichée à cet instant. On masque le texte, on photographie le fond, et on
 *  cherche le pixel le plus clair — c'est lui qui décide.
 *
 *  Usage : node scripts/contraste-hero.mjs [largeur]
 */
import { chromium } from '@playwright/test';

const canal = (v) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]) => 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
const contraste = (a, b) => {
  const [haut, bas] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (haut + 0.05) / (bas + 0.05);
};

const LARGEUR = Number(process.argv[2] ?? 360);
const ROSE_300 = [255, 77, 166];
const BLANC = [255, 255, 255];
const SEUIL = 3; // WCAG AA, grand texte

const nav = await chromium.launch();
const p = await nav.newPage({ viewport: { width: LARGEUR, height: 1200 } });
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 180000 });
await p.waitForTimeout(800);

/*  On vise l'accent rose, pas tout le cadre du titre : sur grand écran le
 *  `<h1>` occupe une colonne bien plus large que son texte, et le pixel le
 *  plus clair de ce cadre peut se trouver là où aucune lettre ne se pose. */
const cadre = await p.locator('section h1 .text-rose-300').first().boundingBox();
await p.evaluate(() => (document.querySelector('section h1').style.visibility = 'hidden'));

const resultats = [];
for (let vue = 1; vue <= 4; vue++) {
  if (vue > 1) await p.waitForTimeout(7200);
  const png = await p.screenshot({ clip: cadre });
  const clair = await p.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = img.width;
    cv.height = img.height;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, img.width, img.height).data;
    let max = [0, 0, 0];
    let maxL = -1;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      if (l > maxL) {
        maxL = l;
        max = [d[i], d[i + 1], d[i + 2]];
      }
    }
    return max;
  }, png.toString('base64'));
  resultats.push({ vue, clair, rose: contraste(ROSE_300, clair), blanc: contraste(BLANC, clair) });
}
await p.evaluate(() => (document.querySelector('section h1').style.visibility = ''));
await nav.close();

for (const r of resultats) {
  console.log(
    `vue ${r.vue} — fond le plus clair rgb(${r.clair.join(',')}) · ` +
      `rose-300 ${r.rose.toFixed(2)}:1 · blanc ${r.blanc.toFixed(2)}:1`,
  );
}
const pireRose = Math.min(...resultats.map((r) => r.rose));
const pireBlanc = Math.min(...resultats.map((r) => r.blanc));
const verdict = pireRose >= SEUIL && pireBlanc >= SEUIL ? 'au-dessus du seuil' : 'SOUS LE SEUIL';
console.log(
  `\n${LARGEUR} px — pire cas : rose ${pireRose.toFixed(2)}:1, blanc ${pireBlanc.toFixed(2)}:1 ` +
    `(seuil grand texte ${SEUIL}:1) → ${verdict}`,
);
process.exit(pireRose >= SEUIL && pireBlanc >= SEUIL ? 0 : 1);
