/** Prépare une photo de bandeau : redimensionne, recadre au besoin, réencode en WebP.
 *
 *  Pas de dépendance d'image : l'encodage se fait dans Chromium, déjà présent
 *  pour les parcours Playwright — même procédé que scripts/preparer-photo.mjs.
 *
 *  Usage :
 *    node scripts/preparer-images.mjs <source> <dest.webp> [largeur] [ratio] [qualite] [rognage]
 *
 *  `ratio` est la largeur divisée par la hauteur du cadre voulu (par exemple
 *  « 16/9 »). Le recadrage est centré horizontalement et remonté d'un sixième
 *  verticalement : sur un portrait en pied, le visage est au tiers haut, pas
 *  au milieu.
 *
 *  `rognage` retire d'abord une part de la largeur, « gauche,droite » en
 *  fractions — « 0,0.22 » enlève 22 % à droite. C'est ce qui déplace le sujet
 *  dans le cadre : sur un bandeau large, l'image est mise à la largeur et le
 *  cadrage CSS n'a plus aucune prise horizontale. Un sujet qu'on veut voir
 *  à droite du titre se place donc ici, pas dans la feuille de style.
 */
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const [
  source,
  destination,
  largeurArg = '1920',
  ratioArg = '',
  qualiteArg = '0.82',
  rognageArg = '0,0',
] = process.argv.slice(2);

if (!source || !destination) {
  console.error(
    'Usage : node scripts/preparer-images.mjs <source> <dest.webp> [largeur] [ratio] [qualite] [rognage]',
  );
  process.exit(1);
}

const largeur = Number(largeurArg);
const qualite = Number(qualiteArg);
const ratio = ratioArg ? ratioArg.split('/').reduce((a, b) => Number(a) / Number(b)) : 0;
const rognage = rognageArg.split(',').map(Number);

const mime = source.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
const data = `data:${mime};base64,` + readFileSync(source).toString('base64');

const nav = await chromium.launch();
const page = await nav.newPage();

const sortie = await page.evaluate(
  async ([src, largeur, ratio, qualite, rognage]) => {
    const img = new Image();
    img.src = src;
    await img.decode();

    // Rognage latéral demandé : il déplace le sujet dans le cadre.
    const bx = Math.round(img.width * rognage[0]);
    const bw = Math.round(img.width * (1 - rognage[0] - rognage[1]));

    // Cadre source : tout si aucun ratio n'est demandé, sinon la plus grande
    // fenêtre de ce ratio qui tient dans ce qui reste.
    let sx = bx, sy = 0, sw = bw, sh = img.height;
    if (ratio > 0) {
      if (bw / img.height > ratio) {
        sw = Math.round(img.height * ratio);
        sx = bx + Math.round((bw - sw) / 2);
      } else {
        sh = Math.round(bw / ratio);
        // Remontée d'un sixième : garde les visages, coupe le sol.
        sy = Math.max(0, Math.round((img.height - sh) / 2 - sh / 6));
      }
    }

    const c = document.createElement('canvas');
    c.width = Math.min(largeur, sw);
    c.height = Math.round((c.width * sh) / sw);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);

    return { url: c.toDataURL('image/webp', qualite), l: c.width, h: c.height };
  },
  [data, largeur, ratio, qualite, rognage],
);

await nav.close();

const octets = Buffer.from(sortie.url.split(',')[1], 'base64');
writeFileSync(destination, octets);
console.log(
  `${destination} · ${sortie.l}×${sortie.h} · ${Math.round(octets.length / 1024)} ko`,
);
