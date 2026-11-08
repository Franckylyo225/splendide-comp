import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const source = process.argv[2];
const sortie = process.argv[3];
const data = 'data:image/png;base64,' + readFileSync(source).toString('base64');

const nav = await chromium.launch();
const page = await nav.newPage();

const cellules = await page.evaluate(async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();

  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;

  // Un pixel « porteur d'encre » : ni blanc, ni transparent.
  const encre = (x, y) => {
    const i = (y * c.width + x) * 4;
    if (d[i + 3] < 24) return false;
    return d[i] < 243 || d[i + 1] < 243 || d[i + 2] < 243;
  };

  // Bandes horizontales (les rangées), puis colonnes dans chaque rangée.
  const bandes = (debut, fin, estVide) => {
    const groupes = [];
    let courant = null;
    for (let i = debut; i < fin; i++) {
      if (!estVide(i)) {
        if (courant === null) courant = i;
      } else if (courant !== null) {
        groupes.push([courant, i - 1]);
        courant = null;
      }
    }
    if (courant !== null) groupes.push([courant, fin - 1]);
    return groupes;
  };

  const ligneVide = (y) => {
    for (let x = 0; x < c.width; x++) if (encre(x, y)) return false;
    return true;
  };

  const rangees = bandes(0, c.height, ligneVide).filter(([a, b]) => b - a > 20);
  const boites = [];

  for (const [y0, y1] of rangees) {
    const colonneVide = (x) => {
      for (let y = y0; y <= y1; y++) if (encre(x, y)) return false;
      return true;
    };
    // Un blanc d'au moins 12 px sépare deux logos.
    const brutes = bandes(0, c.width, colonneVide);
    const fusionnees = [];
    for (const b of brutes) {
      const derniere = fusionnees[fusionnees.length - 1];
      if (derniere && b[0] - derniere[1] < 12) derniere[1] = b[1];
      else fusionnees.push([...b]);
    }

    for (const [x0, x1] of fusionnees.filter(([a, b]) => b - a > 25)) {
      // Rogner au contenu réel, en hauteur, pour cette colonne.
      let hautReel = y1;
      let basReel = y0;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (encre(x, y)) {
            if (y < hautReel) hautReel = y;
            if (y > basReel) basReel = y;
            break;
          }
        }
      }
      boites.push({ x: x0, y: hautReel, w: x1 - x0 + 1, h: basReel - hautReel + 1 });
    }
  }

  // Export de chaque cellule, agrandie ×4 pour rester nette sur écran fin.
  const sorties = [];
  for (const b of boites) {
    const marge = 6;
    const e = document.createElement('canvas');
    const facteur = 2;
    e.width = (b.w + marge * 2) * facteur;
    e.height = (b.h + marge * 2) * facteur;
    const ec = e.getContext('2d');
    ec.imageSmoothingEnabled = true;
    ec.imageSmoothingQuality = 'high';
    ec.drawImage(
      img,
      b.x - marge, b.y - marge, b.w + marge * 2, b.h + marge * 2,
      0, 0, e.width, e.height,
    );
    sorties.push({ ...b, data: e.toDataURL('image/png') });
  }
  return sorties;
}, data);

cellules.forEach((c, i) => {
  const nom = `logo-${String(i + 1).padStart(2, '0')}.png`;
  writeFileSync(join(sortie, nom), Buffer.from(c.data.split(',')[1], 'base64'));
  console.log(`${nom}  ${c.w}×${c.h} px (source) à x=${c.x} y=${c.y}`);
});

await nav.close();
