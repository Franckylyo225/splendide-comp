/** Rogne une image détourée sur son sujet et la réencode en WebP avec
 *  transparence. Pas de dépendance : le rognage se fait dans Chromium, qui
 *  est déjà là pour les tests.
 *  Usage : node scripts/preparer-photo.mjs <source> <destination.webp> [largeurMax]
 */
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const [source, destination, largeurMax = '1100'] = process.argv.slice(2);
const data = 'data:image/png;base64,' + readFileSync(source).toString('base64');

const nav = await chromium.launch();
const page = await nav.newPage();

const sortie = await page.evaluate(
  async ([src, max]) => {
    const img = new Image();
    img.src = src;
    await img.decode();

    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;

    // Boîte du sujet : tout ce qui n'est pas transparent.
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] > 12) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }

    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    const facteur = Math.min(1, Number(max) / w);

    const e = document.createElement('canvas');
    e.width = Math.round(w * facteur);
    e.height = Math.round(h * facteur);
    const ec = e.getContext('2d');
    ec.imageSmoothingQuality = 'high';
    ec.drawImage(img, x0, y0, w, h, 0, 0, e.width, e.height);

    return { w: e.width, h: e.height, source: { w, h, x0, y0 }, data: e.toDataURL('image/webp', 0.9) };
  },
  [data, largeurMax],
);

writeFileSync(destination, Buffer.from(sortie.data.split(',')[1], 'base64'));
console.log(
  `sujet ${sortie.source.w}×${sortie.source.h} à (${sortie.source.x0}, ${sortie.source.y0})` +
    ` → ${sortie.w}×${sortie.h}`,
);
await nav.close();
