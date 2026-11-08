import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';
import type { FileStorage, Visibilite } from './ports';

const RACINE = join(process.cwd(), '.dev');

/** Stockage local. Deux arborescences strictement séparées :
 *  `.dev/storage` pour ce qui est public, `.dev/private` pour les pièces
 *  d'identité, qui ne doivent jamais être servies par le site (brief §14.2). */
export class LocalFileStorage implements FileStorage {
  readonly nom = 'local';

  private resoudre(chemin: string, visibilite: Visibilite): string {
    const relatif = normalize(chemin).replace(/^(\.\.(\/|\\|$))+/, '');
    return join(RACINE, visibilite === 'prive' ? 'private' : 'storage', relatif);
  }

  async enregistrer(
    chemin: string,
    contenu: Buffer | Uint8Array,
    options: { visibilite: Visibilite; typeMime: string },
  ) {
    const absolu = this.resoudre(chemin, options.visibilite);
    await mkdir(dirname(absolu), { recursive: true });
    await writeFile(absolu, contenu);
    const reference = `${options.visibilite}:${chemin}`;
    return options.visibilite === 'public'
      ? { reference, url: `/dev-media/${chemin}` }
      : { reference };
  }

  async lire(reference: string): Promise<Buffer> {
    const [visibilite, ...reste] = reference.split(':');
    return readFile(this.resoudre(reste.join(':'), visibilite as Visibilite));
  }

  async supprimer(reference: string): Promise<void> {
    const [visibilite, ...reste] = reference.split(':');
    await rm(this.resoudre(reste.join(':'), visibilite as Visibilite), { force: true });
  }
}
