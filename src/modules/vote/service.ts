import { and, eq, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import { votes } from '@/db/schema';
import { horloge, rateLimiter } from '@/lib/adapters';
import { detailSql } from '@/lib/erreurs';
import { jourDeVote } from '@/lib/format/date';
import { tronquerIp } from '@/lib/securite/hachage';
import { contexteEdition, contexteParticipation, ficheParSlug } from '@/modules/candidates/requetes';
import { MESSAGES } from './messages';
import { fenetreOuverte, candidateVotable, type RefusVote } from './regles';

export type Echec = {
  ok: false;
  code: RefusVote | 'erreur_technique' | 'ip_manquante';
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

async function dejaVoteAujourdhuiParIp(
  editionId: string,
  ipTronquee: string,
  categorieId: string,
  jour: string,
) {
  const [ligne] = await db
    .select({ id: votes.id })
    .from(votes)
    .where(
      and(
        eq(votes.editionId, editionId),
        eq(votes.ipTronquee, ipTronquee),
        eq(votes.categorieId, categorieId),
        eq(votes.jourVote, jour),
        eq(votes.etat, 'valide'),
      ),
    )
    .limit(1);
  return Boolean(ligne);
}

/** Point d'entrée unique : voter par adresse IP. Un vote par jour par IP par catégorie. */
export async function voterParIp(entree: {
  slug: string;
  ip: string | null;
  empreinte: string | null;
  source: string | null;
}): Promise<SuccesVote | Echec> {
  const maintenant = horloge.maintenant();
  const fiche = await ficheParSlug(entree.slug);
  if (!fiche) return { ok: false, code: 'candidate_indisponible', message: MESSAGES.candidateRetiree };

  const ipTronquee = tronquerIp(entree.ip);
  if (!ipTronquee) return { ok: false, code: 'ip_manquante', message: MESSAGES.serviceIndisponible };

  const edition = contexteEdition(fiche);
  const participation = contexteParticipation(fiche);

  if (edition.phase !== 'votes_ouverts') {
    return { ok: false, code: 'votes_fermes', message: MESSAGES.votesFermesPendantParcours };
  }
  if (!fenetreOuverte(edition, maintenant)) {
    return { ok: false, code: 'hors_fenetre', message: MESSAGES.votesFermesPendantParcours };
  }
  if (!candidateVotable(participation)) {
    return { ok: false, code: 'candidate_indisponible', message: MESSAGES.candidateRetiree };
  }

  const jour = jourDeVote(maintenant);
  if (await dejaVoteAujourdhuiParIp(fiche.edition.id, ipTronquee, fiche.categorie.id, jour)) {
    return { ok: false, code: 'deja_vote', message: MESSAGES.dejaVoteCategorie(fiche.categorie.nom) };
  }

  const parIp = await rateLimiter.consommer(`vote:ip:${ipTronquee}`, 30, 3600);
  if (!parIp.autorise) return { ok: false, code: 'trop_de_demandes', message: MESSAGES.tropDeDemandes };

  try {
    await db.insert(votes).values({
      editionId: fiche.edition.id,
      participationId: fiche.participationId,
      categorieId: fiche.categorie.id,
      votantId: null,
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
    autreCategorie: await autreCategorieDisponibleParIp(
      fiche.edition.id,
      ipTronquee,
      fiche.categorie.id,
      jour,
    ),
  };
}

async function autreCategorieDisponibleParIp(
  editionId: string,
  ipTronquee: string,
  categorieVotee: string,
  jour: string,
) {
  const autres = await db.execute<{ id: string; code: string; nom: string }>(raw`
    select c.id, c.code, c.nom from categories c
    where c.edition_id = ${editionId} and c.id <> ${categorieVotee}
      and not exists (
        select 1 from votes v
        where v.edition_id = ${editionId} and v.ip_tronquee = ${ipTronquee}::inet
          and v.categorie_id = c.id and v.jour_vote = ${jour} and v.etat = 'valide')
    order by c.ordre limit 1`);
  const ligne = autres[0];
  return ligne ? { nom: ligne.nom, code: ligne.code } : null;
}

/** État du bouton pour un visiteur donné (par IP) : appelé après hydratation. */
export async function etatPourVisiteur(slug: string, ip: string | null) {
  const fiche = await ficheParSlug(slug);
  if (!fiche) return { connu: false as const };

  const ipTronquee = tronquerIp(ip);
  const dejaVote = ipTronquee
    ? await dejaVoteAujourdhuiParIp(
        fiche.edition.id,
        ipTronquee,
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
