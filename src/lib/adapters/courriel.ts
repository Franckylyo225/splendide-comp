import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Mailer } from './ports';

const DOSSIER = join(process.cwd(), '.dev', 'mail');

/** Écrit le message dans `.dev/mail/` et affiche son chemin : on recette les
 *  invitations du jury et les accusés de réception sans serveur d'envoi. */
export class ConsoleMailer implements Mailer {
  readonly nom = 'console';

  async envoyer({ destinataire, sujet, html }: { destinataire: string; sujet: string; html: string }) {
    const nom = `${Date.now()}-${destinataire.replace(/[^a-z0-9]/gi, '-')}.html`;
    try {
      await mkdir(DOSSIER, { recursive: true });
      await writeFile(join(DOSSIER, nom), `<!doctype html><meta charset="utf-8"><title>${sujet}</title>${html}`);
      console.info(`  Courriel « ${sujet} » pour ${destinataire} → .dev/mail/${nom}`);
    } catch {
      console.info(`  Courriel « ${sujet} » pour ${destinataire} (non écrit sur disque)`);
    }
    return { envoye: true, reference: nom };
  }
}
