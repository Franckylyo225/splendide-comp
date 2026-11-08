import { and, desc, eq, inArray, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import { anomalies, candidates, categories, participations, votants, votes } from '@/db/schema';

/** Lecture et modération des votes.
 *  Le numéro n'apparaît jamais : seuls ses quatre derniers chiffres sont
 *  affichés, parce que c'est tout ce dont le support a besoin (brief §8.2). */

export type FiltreVotes = {
  editionId: string;
  etat?: 'valide' | 'invalide';
  participationId?: string;
  pays?: string;
  limite?: number;
};

export type LigneVote = {
  id: string;
  creeLe: Date;
  jourVote: string;
  finaliste: string;
  numero: number;
  categorie: string;
  telephone4: string | null;
  pays: string | null;
  canalSource: string | null;
  ipTronquee: string | null;
  etat: string;
  motifInvalidation: string | null;
};

export async function listerVotes(filtre: FiltreVotes): Promise<LigneVote[]> {
  const conditions = [eq(votes.editionId, filtre.editionId)];
  if (filtre.etat) conditions.push(eq(votes.etat, filtre.etat));
  if (filtre.participationId) conditions.push(eq(votes.participationId, filtre.participationId));
  if (filtre.pays) conditions.push(eq(votes.pays, filtre.pays));

  const lignes = await db
    .select({
      id: votes.id,
      creeLe: votes.creeLe,
      jourVote: votes.jourVote,
      prenom: candidates.prenom,
      nom: candidates.nom,
      numero: participations.ordreAffichage,
      categorie: categories.nom,
      telephone4: votants.telephone4,
      pays: votes.pays,
      canalSource: votes.canalSource,
      ipTronquee: votes.ipTronquee,
      etat: votes.etat,
      motifInvalidation: votes.motifInvalidation,
    })
    .from(votes)
    .innerJoin(participations, eq(participations.id, votes.participationId))
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .innerJoin(categories, eq(categories.id, votes.categorieId))
    .leftJoin(votants, eq(votants.id, votes.votantId))
    .where(and(...conditions))
    .orderBy(desc(votes.creeLe))
    .limit(filtre.limite ?? 200);

  return lignes.map((l) => ({
    id: l.id,
    creeLe: l.creeLe,
    jourVote: l.jourVote,
    finaliste: `${l.prenom} ${l.nom}`,
    numero: l.numero,
    categorie: l.categorie,
    telephone4: l.telephone4,
    pays: l.pays,
    canalSource: l.canalSource,
    ipTronquee: l.ipTronquee ? String(l.ipTronquee) : null,
    etat: l.etat,
    motifInvalidation: l.motifInvalidation,
  }));
}

export const MOTIFS_INVALIDATION = [
  'Numéro virtuel détecté',
  'Rafale anormale depuis un même réseau',
  'Automate suspecté',
  'Incitation rémunérée signalée',
  'Erreur technique de l’organisation',
] as const;

/** Invalide un lot de votes. Jamais de suppression : le vote reste, marqué
 *  invalide, avec son motif — c'est ce qui rend le résultat défendable. */
export async function invaliderVotes(entree: {
  ids: string[];
  motif: string;
  commentaire: string;
  utilisateurId: string;
}): Promise<{ ok: true; nombre: number } | { ok: false; message: string }> {
  if (entree.ids.length === 0) return { ok: false, message: 'Aucun vote sélectionné.' };
  if (!entree.motif.trim()) return { ok: false, message: 'Le motif est obligatoire.' };

  const motifComplet = entree.commentaire.trim()
    ? `${entree.motif} — ${entree.commentaire.trim()}`
    : entree.motif;

  const modifies = await db
    .update(votes)
    .set({
      etat: 'invalide',
      invalideLe: new Date(),
      invalidePar: entree.utilisateurId,
      motifInvalidation: motifComplet,
    })
    .where(and(inArray(votes.id, entree.ids), eq(votes.etat, 'valide')))
    .returning({ id: votes.id, participationId: votes.participationId });

  // Les compteurs d'affichage suivent les invalidations.
  const touchees = [...new Set(modifies.map((m) => m.participationId))];
  for (const participationId of touchees) {
    await db.execute(raw`
      update compteurs_votes set
        votes_valides = (select count(*) from votes
                         where participation_id = ${participationId} and etat = 'valide'),
        maj_le = now()
      where participation_id = ${participationId}`);
  }

  await db.execute(
    raw`select audit_append('admin'::acteur_audit, ${entree.utilisateurId}, 'vote.invalide',
                            'votes', null,
                            ${JSON.stringify({ nombre: modifies.length, motif: motifComplet })}::jsonb)`,
  );

  return { ok: true, nombre: modifies.length };
}

export async function anomaliesDe(editionId: string) {
  return db
    .select({
      id: anomalies.id,
      type: anomalies.type,
      score: anomalies.score,
      details: anomalies.details,
      detecteeLe: anomalies.detecteeLe,
      traiteeLe: anomalies.traiteeLe,
      decision: anomalies.decision,
      participationId: anomalies.participationId,
      numero: participations.ordreAffichage,
      prenom: candidates.prenom,
      nom: candidates.nom,
    })
    .from(anomalies)
    .leftJoin(participations, eq(participations.id, anomalies.participationId))
    .leftJoin(candidates, eq(candidates.id, participations.candidateId))
    .where(eq(anomalies.editionId, editionId))
    .orderBy(desc(anomalies.score));
}

/** Export pour contrôle externe. Aucun numéro en clair, jamais. */
export async function exporterVotesCsv(editionId: string): Promise<string> {
  const lignes = await listerVotes({ editionId, limite: 100_000 });
  const entetes = [
    'horodatage',
    'jour_vote',
    'finaliste',
    'numero_finaliste',
    'categorie',
    'numero_votant_4_derniers',
    'pays',
    'source',
    'ip_tronquee',
    'etat',
    'motif_invalidation',
  ];

  const echapper = (v: unknown) => {
    const t = v === null || v === undefined ? '' : String(v);
    return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };

  const corps = lignes.map((l) =>
    [
      l.creeLe.toISOString(),
      l.jourVote,
      l.finaliste,
      String(l.numero).padStart(2, '0'),
      l.categorie,
      l.telephone4 ?? '',
      l.pays ?? '',
      l.canalSource ?? '',
      l.ipTronquee ?? '',
      l.etat,
      l.motifInvalidation ?? '',
    ]
      .map(echapper)
      .join(';'),
  );

  return [entetes.join(';'), ...corps].join('\n');
}
