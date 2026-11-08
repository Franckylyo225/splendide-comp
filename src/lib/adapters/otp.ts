import { appendFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { OtpSender, ResultatEnvoiOtp } from './ports';

const JOURNAL = join(process.cwd(), '.dev', 'otp.log');

/** Adaptateur local : n'envoie rien, écrit le code dans le terminal et dans
 *  `.dev/otp.log`. C'est ce qui permet de développer et de recetter le parcours de
 *  vote sans compte WhatsApp Business et sans dépenser un franc. */
export class ConsoleOtpSender implements OtpSender {
  readonly nom = 'console';

  async envoyer({
    e164,
    code,
    canal,
    prenomCandidate,
  }: {
    e164: string;
    code: string;
    canal: 'whatsapp' | 'sms';
    prenomCandidate: string;
  }): Promise<ResultatEnvoiOtp> {
    const ligne = `${new Date().toISOString()}  ${canal.padEnd(8)}  ${e164}  code=${code}  pour=${prenomCandidate}`;
    console.info(`\n  ┌─ Code de vote (${canal})\n  │  ${e164} → ${code}\n  └─ vote pour ${prenomCandidate}\n`);
    try {
      await mkdir(dirname(JOURNAL), { recursive: true });
      await appendFile(JOURNAL, ligne + '\n', 'utf8');
    } catch {
      // Le journal de développement ne doit jamais faire échouer un envoi.
    }
    return { envoye: true, canal, reference: 'console', coutUnitaire: 0 };
  }
}
