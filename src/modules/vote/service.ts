import { and, eq, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import { votes } from '@/db/schema';
import { captcha, horloge, rateLimiter } from '@/lib/adapters';
import { detailSql } from '@/lib/erreurs';
import { jourDeVote } from '@/lib/format/date';
import { tronquerIp } from '@/lib/securite/hachage';
import { contexteEdition, contexteParticipation, ficheParSlug } from '@/modules/candidates/requetes';
import { MESSAGES } from './messages';
import { fenetreOuverte, candidateVotable, type RefusVote } from './regles';

export type Echec = {
  ok: false;
  code: RefusVote | 'erreur_technique' | 'appareil_manquant';
  message: string;
};

export type SuccesVote = {
  ok: true;
  prenom: string;
  slug: string;
  autreCategorie: { nom: string; code: string } | null;
};


async function journaliser(
  action: string,
  details: Record<string, unknown>,
  acteur: 'votant' | 'systeme' = 'votant',
  ip?: string | null,
) {
  try {
    await db.execute(
      raw`select audit_append(${acteur}::acteur_audit, null, ${action}, 'vote', null,
                              ${JSON.stringify(details)}::jsonb, ${ip ?? null}::inet)`,
    );
  } catch {
    // Le journal ne doit jamais faire échouer un vote.
  }
}

async function dejaVoteAujourdhui(
  editionId: string,
  appareil: string,
  categorieId: string,
  jour: string,
) {
  const [ligne] = await db
    .select({ id: votes.id })
    .from(votes)
    .where(
      and(
        eq(votes.editionId, editionId),
        eq(votes.appareil, appareil),
        eq(votes.categorieId, categorieId),
        eq(votes.jourVote, jour),
        eq(votes.etat, 'valide'),
      ),
    )
    .limit(1);
  return Boolean(ligne);
}

/** Point d'entrée unique : voter en un clic.
 *
 *  Une voix par **appareil**, par catégorie et par jour. L'unicité est portée
 *  par l'index partiel `votes_unicite` : la vérification ci-dessous ne sert
 *  qu'à répondre joliment, pas à garantir la règle. Sous charge, deux clics
 *  simultanés passent tous les deux ce test et c'est la base qui tranche —
 *  d'où le rattrapage de la violation plus bas. Ne jamais remplacer l'un par
 *  l'autre.
 *
 *  L'IP n'est plus une clé d'unicité, seulement un plafond journalier
 *  (`editions.plafond_votes_par_ip_jour`) : chez un opérateur mobile ivoirien,
 *  des milliers d'abonnés partagent une adresse. Un vote sans IP reste donc
 *  recevable ; un vote sans appareil, non. */
export async function voter(entree: {
  slug: string;
  appareil: string | null;
  /** Vrai quand le client a présenté son cookie d'appareil. Faux quand le
   *  middleware vient de le fabriquer — ce qui, au moment de voter, veut dire
   *  que le cookie n'a pas été conservé. */
  appareilConnu: boolean;
  /** Jeton du captcha, quand le navigateur exécute JavaScript. Absent sur le
   *  chemin sans script, qui reste légitime. */
  jetonCaptcha: string | null;
  ip: string | null;
  empreinte: string | null;
  source: string | null;
}): Promise<SuccesVote | Echec> {
  const maintenant = horloge.maintenant();
  const fiche = await ficheParSlug(entree.slug);
  if (!fiche) return { ok: false, code: 'candidate_indisponible', message: MESSAGES.candidateRetiree };

  // Sans appareil, il n'y a pas de clé d'unicité : on refuse plutôt que
  // d'enregistrer une voix que rien ne limite. En pratique le middleware en
  // pose toujours un ; s'il manque, c'est un défaut de déploiement.
  if (!entree.appareil) {
    return { ok: false, code: 'appareil_manquant', message: MESSAGES.serviceIndisponible };
  }

  // L'appareil doit avoir été **présenté**, pas fabriqué à l'instant. C'est ce
  // qui oblige un client automatisé à conserver son cookie — et dès qu'il le
  // conserve, son appareil est stable et l'index `votes_unicite` ne lui laisse
  // qu'une voix par catégorie et par jour.
  //
  // Une vraie votante n'est jamais gênée : elle charge la fiche avant de
  // cliquer, et c'est ce chargement qui pose le cookie. Seul un navigateur qui
  // refuse les cookies est écarté, et sans cookie il n'y a pas d'appareil,
  // donc pas de règle « une voix par appareil » possible.
  if (!entree.appareilConnu) {
    return { ok: false, code: 'appareil_manquant', message: MESSAGES.pageARecharger };
  }

  const ipTronquee = tronquerIp(entree.ip);

  // Le captcha ne juge que les requêtes venues d'un navigateur qui exécute
  // JavaScript. Sans jeton de captcha, on ne refuse pas : le vote sans script
  // est une exigence du projet. C'est le jeton de vote ci-dessus qui tient ce
  // chemin-là.
  if (captcha.nom !== 'pass' && entree.jetonCaptcha) {
    const humain = await captcha.verifier(entree.jetonCaptcha, ipTronquee ?? undefined);
    if (!humain) {
      return { ok: false, code: 'erreur_technique', message: MESSAGES.captchaRefuse };
    }
  }

  const edition = contexteEdition(fiche);
  const participation = contexteParticipation(fiche);

  if (!fenetreOuverte(edition, maintenant)) {
    return { ok: false, code: 'votes_fermes', message: MESSAGES.votesFermesPendantParcours };
  }
  if (!candidateVotable(participation)) {
    return { ok: false, code: 'candidate_indisponible', message: MESSAGES.candidateRetiree };
  }

  const jour = jourDeVote(maintenant);
  if (await dejaVoteAujourdhui(fiche.edition.id, entree.appareil, fiche.categorie.id, jour)) {
    return { ok: false, code: 'deja_vote', message: MESSAGES.dejaVoteCategorie(fiche.categorie.nom) };
  }

  // Deux plafonds, deux rôles. L'appareil borne l'acharnement d'un seul
  // navigateur ; l'IP borne une salle entière, et son plafond se règle en
  // back-office parce qu'il dépend du réseau réel, pas du code.
  const parAppareil = await rateLimiter.consommer(`vote:appareil:${entree.appareil}`, 20, 3600);
  if (!parAppareil.autorise) {
    return { ok: false, code: 'trop_de_demandes', message: MESSAGES.tropDeDemandes };
  }
  if (ipTronquee) {
    const parIp = await rateLimiter.consommer(
      `vote:ip:${ipTronquee}:${jour}`,
      fiche.edition.plafondVotesParIpJour,
      24 * 3600,
    );
    if (!parIp.autorise) {
      return { ok: false, code: 'trop_de_demandes', message: MESSAGES.tropDeDemandes };
    }
  }

  try {
    await db.insert(votes).values({
      editionId: fiche.edition.id,
      participationId: fiche.participationId,
      categorieId: fiche.categorie.id,
      appareil: entree.appareil,
      jourVote: jour,
      creeLe: maintenant,
      canalSource: entree.source,
      ipTronquee,
      empreinteAppareil: entree.empreinte,
    });
  } catch (e) {
    const message = detailSql(e);
    if (message.includes('votes_unicite')) {
      return { ok: false, code: 'deja_vote', message: MESSAGES.dejaVoteCategorie(fiche.categorie.nom) };
    }
    if (message.includes('votes_fermes') || message.includes('hors_fenetre_de_vote')) {
      return { ok: false, code: 'votes_fermes', message: MESSAGES.votesFermesPendantParcours };
    }
    return { ok: false, code: 'erreur_technique', message: MESSAGES.serviceIndisponible };
  }

  await db.execute(raw`
    insert into compteurs_votes (participation_id, votes_valides, maj_le)
    values (${fiche.participationId}, 1, now())
    on conflict (participation_id)
    do update set votes_valides = compteurs_votes.votes_valides + 1, maj_le = now()`);

  await journaliser(
    'vote.cree',
    { participation: fiche.participationId, categorie: fiche.categorie.code },
    'votant',
    ipTronquee,
  );

  return {
    ok: true,
    prenom: fiche.prenom,
    slug: fiche.slug,
    autreCategorie: await autreCategorieDisponible(
      fiche.edition.id,
      entree.appareil,
      fiche.categorie.id,
      jour,
    ),
  };
}

/** « Tu peux encore voter dans la catégorie X » : la proposition qui fait
 *  revenir une votante le même jour, au lieu d'attendre demain. */
async function autreCategorieDisponible(
  editionId: string,
  appareil: string,
  categorieVotee: string,
  jour: string,
) {
  const autres = await db.execute<{ id: string; code: string; nom: string }>(raw`
    select c.id, c.code, c.nom from categories c
    where c.edition_id = ${editionId} and c.id <> ${categorieVotee}
      and not exists (
        select 1 from votes v
        where v.edition_id = ${editionId} and v.appareil = ${appareil}
          and v.categorie_id = c.id and v.jour_vote = ${jour} and v.etat = 'valide')
    order by c.ordre limit 1`);
  const ligne = autres[0];
  return ligne ? { nom: ligne.nom, code: ligne.code } : null;
}

/** État du bouton pour cet appareil : appelé après hydratation, parce que la
 *  page elle-même est pré-rendue et partagée entre tous les visiteurs. */
export async function etatPourVisiteur(slug: string, appareil: string | null) {
  const fiche = await ficheParSlug(slug);
  if (!fiche) return { connu: false as const };

  const dejaVote = appareil
    ? await dejaVoteAujourdhui(
        fiche.edition.id,
        appareil,
        fiche.categorie.id,
        jourDeVote(horloge.maintenant()),
      )
    : false;

  return {
    connu: true as const,
    dejaVote,
    categorie: fiche.categorie.nom,
  };
}

/** Prénom et slug depuis un identifiant de participation. */
export async function candidateDeLaParticipation(participationId: string) {
  const { candidates, participations } = await import('@/db/schema');
  const [ligne] = await db
    .select({ prenom: candidates.prenom, slug: candidates.slug })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .where(eq(participations.id, participationId))
    .limit(1);
  return ligne ?? null;
}
