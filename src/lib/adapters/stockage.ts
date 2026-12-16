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

/** Stockage Supabase. Le site tourne sur un hébergement sans disque durable :
 *  un fichier écrit à côté du code disparaît au déploiement suivant, et sur
 *  Vercel l'écriture échoue même tout de suite. Les photos et les logos
 *  déposés depuis le back-office vont donc dans deux compartiments Supabase.
 *
 *  Pas de SDK : l'API de stockage est du HTTP, et une dépendance de moins est
 *  une dépendance de moins à suivre jusqu'à la finale.
 *
 *  Deux compartiments, comme en local deux arborescences : le public est en
 *  lecture libre, le privé ne s'ouvre qu'avec la clé de service, qui ne quitte
 *  jamais le serveur. Les pièces d'identité vivent dans le second (brief §14.2).
 */
export class SupabaseStorage implements FileStorage {
  readonly nom = 'supabase';

  constructor(
    private readonly base: string,
    private readonly cle: string,
    private readonly compartiments: { public: string; prive: string },
  ) {
    if (!base || !cle) {
      throw new Error(
        'SUPABASE_URL et SUPABASE_SERVICE_KEY sont nécessaires quand STORAGE=supabase.',
      );
    }
  }

  private compartiment(visibilite: Visibilite): string {
    return visibilite === 'prive' ? this.compartiments.prive : this.compartiments.public;
  }

  /** Un chemin ne remonte jamais d'un cran : `..` est refusé, pas nettoyé en
   *  silence, pour qu'une tentative se voie dans les journaux. */
  private verifier(chemin: string): string {
    if (chemin.includes('..') || chemin.startsWith('/')) {
      throw new Error(`Chemin de stockage refusé : ${chemin}`);
    }
    return chemin.split('/').map(encodeURIComponent).join('/');
  }

  private url(visibilite: Visibilite, chemin: string): string {
    return `${this.base}/storage/v1/object/${this.compartiment(visibilite)}/${this.verifier(chemin)}`;
  }

  async enregistrer(
    chemin: string,
    contenu: Buffer | Uint8Array,
    options: { visibilite: Visibilite; typeMime: string },
  ) {
    const reponse = await fetch(this.url(options.visibilite, chemin), {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.cle}`,
        'content-type': options.typeMime,
        // Un même nom réécrit le fichier : les noms portent déjà un
        // horodatage, donc une collision est une reprise, pas un écrasement.
        'x-upsert': 'true',
      },
      body: new Uint8Array(contenu),
    });
    if (!reponse.ok) {
      throw new Error(`Dépôt refusé par le stockage (${reponse.status}) : ${await reponse.text()}`);
    }
    const reference = `${options.visibilite}:${chemin}`;
    return options.visibilite === 'public'
      ? {
          reference,
          url: `${this.base}/storage/v1/object/public/${this.compartiments.public}/${this.verifier(chemin)}`,
        }
      : { reference };
  }

  async lire(reference: string): Promise<Buffer> {
    const [visibilite, ...reste] = reference.split(':');
    const reponse = await fetch(this.url(visibilite as Visibilite, reste.join(':')), {
      headers: { authorization: `Bearer ${this.cle}` },
    });
    if (!reponse.ok) {
      throw new Error(`Fichier illisible (${reponse.status}) : ${reference}`);
    }
    return Buffer.from(await reponse.arrayBuffer());
  }

  async supprimer(reference: string): Promise<void> {
    const [visibilite, ...reste] = reference.split(':');
    const reponse = await fetch(this.url(visibilite as Visibilite, reste.join(':')), {
      method: 'DELETE',
      headers: { authorization: `Bearer ${this.cle}` },
    });
    // 404 : le fichier n'est déjà plus là, c'est le résultat demandé.
    if (!reponse.ok && reponse.status !== 404) {
      throw new Error(`Suppression refusée (${reponse.status}) : ${reference}`);
    }
  }
}
