import type { Metadata } from 'next';
import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { editions, prix, reglesDeVote } from '@/db/schema';
import { CONTACT } from '@/lib/contact';
import { dateHeure, dateLongue } from '@/lib/format/date';
import { INDICATIFS_DEFAUT } from '@/lib/format/telephone';
import { PageLegale, type SectionLegale } from '@/ui/components/PageLegale';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Règlement des votes',
  description:
    'Règlement du vote du public de la finale digitale de Splendide Compétition : gratuité, période, limites, fraude, données et résultats.',
};

const PAYS: Record<string, string> = {
  '225': 'Côte d’Ivoire',
  '33': 'France',
  '1': 'États-Unis et Canada',
  '39': 'Italie',
  '34': 'Espagne',
  '32': 'Belgique',
  '49': 'Allemagne',
  '44': 'Royaume-Uni',
  '212': 'Maroc',
  '226': 'Burkina Faso',
  '223': 'Mali',
  '221': 'Sénégal',
  '233': 'Ghana',
};

/** Le règlement n'est pas un texte figé dans le code : il est composé à partir
 *  des règles réellement appliquées par le site (`regles_de_vote`). Changer une
 *  limite en back-office change le règlement publié — c'est la seule façon de
 *  garantir qu'ils ne divergent jamais. */
export default async function PageReglement() {
  const [ligne] = await db
    .select({ edition: editions, regles: reglesDeVote })
    .from(editions)
    .leftJoin(reglesDeVote, eq(reglesDeVote.editionId, editions.id))
    .where(eq(editions.estPubliee, true))
    .orderBy(desc(editions.annee))
    .limit(1);

  const e = ligne?.edition;
  const r = ligne?.regles;
  const lesPrix = e
    ? await db.select().from(prix).where(eq(prix.editionId, e.id))
    : [];
  const prixPublic = lesPrix.find((p) => p.modeAttribution === 'vote_public_seul');

  const indicatifs = r?.indicatifsAutorises ?? INDICATIFS_DEFAUT;
  const poidsPublic = e ? Math.round(Number(e.poidsPublic) * 100) : null;

  // Entre deux éditions, le règlement reste consultable mais il ne doit pas
  // laisser croire qu'un vote est ouvert.
  const votesPasses = Boolean(
    e && e.phaseCourante !== 'votes_ouverts' && r?.fermeture && r.fermeture < new Date(),
  );

  const periode =
    r?.ouverture && r?.fermeture
      ? `du ${dateHeure(r.ouverture)} au ${dateHeure(r.fermeture)}, heure d’Abidjan`
      : 'dates à confirmer';

  const sections: SectionLegale[] = [
    {
      id: 'objet',
      titre: 'Objet',
      contenu: (
        <p>
          Le présent règlement encadre le vote du public de la finale digitale de Splendide
          Compétition{e ? `, édition ${e.annee}` : ''}, organisée par Gouli &amp; Co.
        </p>
      ),
    },
    {
      id: 'gratuite',
      titre: 'Gratuité',
      contenu: (
        <p>
          Le vote est gratuit. Seul le coût éventuel de la connexion internet reste à la charge du
          votant. Aucun SMS surtaxé n’est utilisé, et aucun paiement n’est jamais demandé pour
          voter.
        </p>
      ),
    },
    {
      id: 'periode',
      titre: 'Période',
      contenu: votesPasses ? (
        <>
          <p>Les votes de l’édition {e?.annee} étaient ouverts {periode}.</p>
          <p>
            Ils sont clos. Ce règlement est celui de la dernière édition : il sera mis à jour dès
            que la prochaine finale digitale sera programmée.
          </p>
        </>
      ) : (
        <p>Les votes sont ouverts {periode}.</p>
      ),
    },
    {
      id: 'qui',
      titre: 'Qui peut voter',
      contenu: (
        <>
          <p>
            Toute personne disposant d’un numéro de téléphone mobile joignable dans l’un des pays
            suivants :
          </p>
          <ul className="list-disc space-y-s-1 pl-s-6">
            {indicatifs.map((i) => (
              <li key={i}>
                {PAYS[i] ?? `Indicatif +${i}`} <span className="text-gris-600">(+{i})</span>
              </li>
            ))}
          </ul>
        </>
      ),
    },
    {
      id: 'comment',
      titre: 'Comment voter',
      contenu: (
        <p>
          Depuis la fiche d’une finaliste, en saisissant son numéro de téléphone puis le code à six
          chiffres reçu sur {r?.canalOtpPrimaire === 'sms' ? 'SMS' : 'WhatsApp'}
          {r?.canalOtpRepli ? `, ou par ${r.canalOtpRepli === 'sms' ? 'SMS' : 'WhatsApp'} en cas de non-réception` : ''}.
          Le code est valable {Math.round((r?.validiteCodeSecondes ?? 300) / 60)} minutes et accepte{' '}
          {r?.tentativesCodeMax ?? 3} tentatives.
        </p>
      ),
    },
    {
      id: 'limite',
      titre: 'Limite de votes',
      contenu: (
        <p>
          {r?.votesParPeriode ?? 1} vote par numéro
          {r?.portee === 'par_categorie' ? ', par catégorie' : ''}, et par jour calendaire, à l’heure
          d’Abidjan. Un numéro vérifié reste reconnu pendant{' '}
          {r?.dureeSessionJours ?? 30} jours : il n’est pas nécessaire de recevoir un nouveau code à
          chaque vote.
        </p>
      ),
    },
    {
      id: 'ce-que-le-vote-decide',
      titre: 'Ce que le vote décide',
      contenu: (
        <p>
          Le vote du public compte pour {poidsPublic ?? '[à confirmer]'} % du classement de chaque
          catégorie.
          {prixPublic
            ? ` Le prix « ${prixPublic.nom} » est attribué à 100 % par le vote du public, toutes catégories confondues.`
            : ''}
        </p>
      ),
    },
    {
      id: 'fraude',
      titre: 'Fraude',
      contenu: (
        <p>
          Tout vote obtenu par un numéro virtuel, un automate, un contournement des limites ou une
          incitation rémunérée peut être invalidé. L’organisateur peut invalider des votes jusqu’à
          la proclamation ; chaque invalidation est motivée et consignée dans un journal d’audit
          infalsifiable.
        </p>
      ),
    },
    {
      id: 'donnees',
      titre: 'Données personnelles',
      contenu: (
        <p>
          Le numéro de téléphone est utilisé uniquement pour vérifier l’unicité du vote. Il est
          conservé sous forme hachée, jamais en clair, et n’est ni publié, ni cédé, ni utilisé à des
          fins commerciales.{' '}
          <Link href="/confidentialite" className="font-bold text-rose-600 underline">
            Voir la politique de confidentialité
          </Link>
          .
        </p>
      ),
    },
    {
      id: 'resultats',
      titre: 'Résultats',
      contenu: (
        <p>
          Les compteurs sont gelés à la clôture, vérifiés, puis proclamés lors de la cérémonie. La
          méthode de calcul est publiée avec les résultats.
        </p>
      ),
    },
    {
      id: 'reclamation',
      titre: 'Réclamation',
      contenu: (
        <p>
          Par WhatsApp au {CONTACT.whatsapp}, dans les 48 heures suivant la proclamation des
          résultats.
        </p>
      ),
    },
    {
      id: 'acceptation',
      titre: 'Acceptation',
      contenu: (
        <p>
          Voter vaut acceptation du présent règlement
          {r?.reglementVersion ? `, version ${r.reglementVersion}` : ''}.
        </p>
      ),
    },
  ];

  return (
    <PageLegale
      titre="Règlement des votes"
      chapo="Ce règlement décrit exactement les règles appliquées par le site. Il est composé à partir des paramètres de l’édition en cours : si une règle change, ce texte change avec elle."
      version={r?.reglementVersion ?? null}
      miseAJour={r?.ouverture ? dateLongue(r.ouverture, { annee: true }) : null}
      avertissement="Projet de règlement : il doit être relu et validé par un juriste avant l’ouverture des votes."
      sections={sections}
    />
  );
}
