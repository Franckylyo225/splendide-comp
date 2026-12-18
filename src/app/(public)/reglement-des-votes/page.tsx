import type { Metadata } from 'next';
import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { editions, prix } from '@/db/schema';
import { CONTACT } from '@/lib/contact';
import { dateHeure, dateLongue } from '@/lib/format/date';
import { partsEnPourcents } from '@/modules/edition/accueil';
import { statutEdition } from '@/modules/edition/statut';
import { PageLegale, type SectionLegale } from '@/ui/components/PageLegale';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Règlement des votes',
  description:
    'Règlement du vote du public de la finale digitale de Splendide Compétition : gratuité, période, limites, fraude, données et résultats.',
};

/** Le règlement n'est pas un texte figé dans le code : il est composé à partir
 *  des règles réellement appliquées par le site — la fenêtre de vote, les deux
 *  parts du classement, le plafond par adresse IP. Changer un réglage en
 *  back-office change le règlement publié. C'est la seule façon de garantir
 *  qu'ils ne divergent jamais.
 *
 *  La version précédente de cette page décrivait un vote vérifié par un code
 *  reçu sur WhatsApp. Ce n'est plus la règle : le vote se fait en un clic, et
 *  son unicité tient à l'appareil. Publier l'ancien texte aurait été publier
 *  une règle fausse. */
export default async function PageReglement() {
  const [e] = await db
    .select()
    .from(editions)
    .where(eq(editions.estPubliee, true))
    .orderBy(desc(editions.annee))
    .limit(1);

  const lesPrix = e ? await db.select().from(prix).where(eq(prix.editionId, e.id)) : [];
  const prixPublic = lesPrix.find((p) => p.modeAttribution === 'vote_public_seul');

  // Arrondir les deux parts séparément donnerait 101 % : on en arrondit une et
  // on déduit l'autre.
  const parts = e ? partsEnPourcents(Number(e.partPublic)) : null;
  const partPublic = parts?.public ?? null;
  const partJury = parts?.jury ?? null;
  const statut = e ? statutEdition(e, new Date()) : null;

  // Entre deux éditions, le règlement reste consultable — mais il ne doit pas
  // laisser croire qu'un vote est ouvert.
  const votesPasses = statut === 'votes_clos' || statut === 'resultats_publies';
  const votesAVenir = statut === 'votes_a_venir' || statut === 'brouillon';

  const periode =
    e?.ouvertureVotes && e?.fermetureVotes
      ? `du ${dateHeure(e.ouvertureVotes)} au ${dateHeure(e.fermetureVotes)}, heure d’Abidjan`
      : 'dates à confirmer';

  const sections: SectionLegale[] = [
    {
      id: 'objet',
      titre: 'Objet',
      contenu: (
        <p>
          Le présent règlement encadre le vote du public de la finale digitale de Splendide
          Compétition{e ? `, édition ${e.annee}` : ''}, organisée par ENTREPRISE GOULI-CO.
        </p>
      ),
    },
    {
      id: 'gratuite',
      titre: 'Gratuité',
      contenu: (
        <p>
          Le vote est gratuit et ne demande aucune inscription. Seul le coût éventuel de la
          connexion internet reste à la charge du votant. Aucun SMS surtaxé n’est utilisé, et aucun
          paiement n’est jamais demandé pour voter.
        </p>
      ),
    },
    {
      id: 'periode',
      titre: 'Période',
      contenu: votesPasses ? (
        <>
          <p>
            Les votes de l’édition {e?.annee} étaient ouverts {periode}.
          </p>
          <p>
            Ils sont clos. Ce règlement est celui de la dernière édition : il sera mis à jour dès
            que la prochaine finale digitale sera programmée.
          </p>
        </>
      ) : votesAVenir ? (
        <p>Les votes ouvriront {periode}.</p>
      ) : (
        <p>Les votes sont ouverts {periode}.</p>
      ),
    },
    {
      id: 'qui',
      titre: 'Qui peut voter',
      contenu: (
        <p>
          Toute personne, où qu’elle se trouve. Il n’y a ni inscription, ni compte, ni numéro de
          téléphone à fournir : il suffit d’ouvrir la fiche d’une finaliste.
        </p>
      ),
    },
    {
      id: 'comment',
      titre: 'Comment voter',
      contenu: (
        <p>
          Depuis la fiche d’une finaliste, en appuyant sur le bouton Voter. Un seul appui suffit.
          Le vote fonctionne aussi sans JavaScript, pour les téléphones et les connexions les plus
          modestes.
        </p>
      ),
    },
    {
      id: 'limite',
      titre: 'Limite de votes',
      contenu: (
        <>
          <p>
            <strong>Une voix par appareil et par jour calendaire</strong>, à l’heure d’Abidjan,
            toutes catégories confondues. Une seule finaliste par jour, donc : celle que tu choisis
            reçoit ta voix du jour. Tu peux revenir voter chaque jour jusqu’à la clôture.
          </p>
          <p>
            L’appareil est reconnu par un identifiant que notre serveur dépose sur le navigateur au
            premier passage. Cet identifiant ne contient aucune donnée personnelle et ne sert qu’à
            cette limite.
          </p>
          <p>
            Un plafond de {e?.plafondVotesParIpJour ?? 40} voix par jour et par connexion internet
            s’applique également, afin qu’un même réseau ne puisse pas peser indûment sur le
            résultat. Ce plafond est volontairement large : plusieurs personnes partagent souvent la
            même connexion.
          </p>
        </>
      ),
    },
    {
      id: 'ce-que-le-vote-decide',
      titre: 'Ce que le vote décide',
      contenu: (
        <>
          <p>
            Le vote du public compte pour {partPublic ?? '[à confirmer]'} % du classement de chaque
            catégorie ; la note du jury pour {partJury ?? '[à confirmer]'} %.
          </p>
          <p>
            Dans chaque catégorie, le vote du public est ramené sur 20 par rapport à la finaliste la
            plus votée : celle qui reçoit le plus de voix obtient le maximum, les autres en
            proportion de leurs voix.
            {prixPublic
              ? ` Le prix « ${prixPublic.nom} » est, lui, attribué à 100 % par le vote du public, toutes catégories confondues.`
              : ''}
          </p>
        </>
      ),
    },
    {
      id: 'fraude',
      titre: 'Fraude',
      contenu: (
        <>
          <p>
            Tout vote obtenu par un automate, par un contournement des limites ou par une incitation
            rémunérée peut être invalidé. L’organisateur peut invalider des votes jusqu’à la
            proclamation ; chaque invalidation est motivée et consignée dans un journal d’audit
            infalsifiable.
          </p>
          <p>
            Un vote invalidé n’est jamais effacé : il reste enregistré, marqué comme invalide et
            accompagné de son motif. C’est ce qui rend le résultat vérifiable.
          </p>
        </>
      ),
    },
    {
      id: 'donnees',
      titre: 'Données personnelles',
      contenu: (
        <>
          <p>
            Aucun numéro de téléphone, aucune adresse e-mail et aucun nom ne sont demandés pour
            voter. Sont enregistrés avec chaque voix : l’identifiant d’appareil décrit plus haut,
            l’adresse de connexion <strong>tronquée</strong> — les derniers chiffres sont retirés,
            de sorte qu’elle ne désigne pas un abonné — et la page d’où vient le vote.
          </p>
          <p>
            Ces éléments servent uniquement à faire respecter les limites et à repérer les
            anomalies. Ils ne sont ni publiés, ni cédés, ni utilisés à des fins commerciales.{' '}
            <Link href="/confidentialite" className="font-bold text-rose-600 underline">
              Voir la politique de confidentialité
            </Link>
            .
          </p>
        </>
      ),
    },
    {
      id: 'resultats',
      titre: 'Résultats',
      contenu: (
        <p>
          Les compteurs sont gelés à la clôture, vérifiés, puis proclamés lors de la cérémonie. La
          méthode de calcul est publiée avec les résultats, et les scores proclamés ne sont jamais
          recalculés.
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
      contenu: <p>Voter vaut acceptation du présent règlement.</p>,
    },
  ];

  return (
    <PageLegale
      titre="Règlement des votes"
      chapo="Ce règlement décrit exactement les règles appliquées par le site. Il est composé à partir des paramètres de l’édition en cours : si une règle change, ce texte change avec elle."
      version={null}
      miseAJour={e?.ouvertureVotes ? dateLongue(e.ouvertureVotes, { annee: true }) : null}
      avertissement="Projet de règlement : il doit être relu et validé par un juriste avant l’ouverture des votes."
      sections={sections}
    />
  );
}
