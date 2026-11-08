import { and, eq, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import { candidates, otpDemandes, participations, reglesDeVote, votants, votes } from '@/db/schema';
import { captcha, horloge, otpSender, rateLimiter } from '@/lib/adapters';
import { jourDeVote } from '@/lib/format/date';
import { normaliserNumero } from '@/lib/format/telephone';
import { codeCorrespond, genererCodeOtp, hacherCode, hacherTelephone, tronquerIp } from '@/lib/securite/hachage';
import { contexteEdition, contexteParticipation, ficheParSlug } from '@/modules/candidates/requetes';
import { MESSAGES, masquerNumero } from './messages';
import { etatDuCode, refusAvantEnvoi, type RefusVote } from './regles';

/** Le service applique les règles de regles.ts, parle à la base et aux
 *  adaptateurs, et ne renvoie que des résultats déjà traduits en français.
 *  Les routes HTTP et les pages de repli sans JavaScript l'appellent toutes
 *  les deux : la logique du vote n'existe qu'ici. */

export type Echec = { ok: false; code: RefusVote | 'erreur_technique' | 'code_faux' | 'code_expire' | 'code_epuise' | 'intention_inconnue'; message: string; essaisRestants?: number };
export type SuccesDemande = {
  ok: true;
  demandeId: string;
  canal: 'whatsapp' | 'sms';
  numeroMasque: string;
};

/** Quand l'édition n'exige pas de code, la saisie du numéro vaut vote :
 *  il n'y a pas d'étape 2. */
export type SuccesVoteDirect = SuccesVote & { voteDirect: true };
export type SuccesVote = {
  ok: true;
  prenom: string;
  slug: string;
  votantId: string;
  dureeSessionJours: number;
  autreCategorie: { nom: string; code: string } | null;
};

const MESSAGE_REFUS: Record<RefusVote, (categorie: string) => string> = {
  votes_fermes: () => MESSAGES.votesFermesPendantParcours,
  hors_fenetre: () => MESSAGES.votesFermesPendantParcours,
  candidate_indisponible: () => MESSAGES.candidateRetiree,
  deja_vote: (categorie) => MESSAGES.dejaVoteCategorie(categorie),
  indicatif_non_autorise: () => MESSAGES.indicatifNonAutorise,
  numero_invalide: () => MESSAGES.numeroIncomplet,
  numero_bloque: () => MESSAGES.numeroBloque,
  trop_de_demandes: () => MESSAGES.tropDeDemandes,
};

/** Drizzle enveloppe l'erreur PostgreSQL : le nom de la contrainte violée ou
 *  celui de l'exception levée par un déclencheur se trouvent dans la cause,
 *  pas dans le message du dessus. On parcourt donc la chaîne. */
function detailSql(e: unknown): string {
  const morceaux: string[] = [];
  let courant: unknown = e;
  for (let i = 0; i < 5 && courant; i++) {
    if (courant instanceof Error) {
      morceaux.push(courant.message);
      const avec = courant as Error & { constraint_name?: string; detail?: string };
      if (avec.constraint_name) morceaux.push(avec.constraint_name);
      if (avec.detail) morceaux.push(avec.detail);
      courant = courant.cause;
    } else {
      morceaux.push(String(courant));
      break;
    }
  }
  return morceaux.join(' | ');
}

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
    // Le journal ne doit jamais faire échouer un vote ; l'incident est visible
    // par la rupture de volume dans le tableau de bord.
  }
}

async function dejaVoteAujourdhui(editionId: string, votantId: string, categorieId: string, jour: string) {
  const [ligne] = await db
    .select({ id: votes.id })
    .from(votes)
    .where(
      and(
        eq(votes.editionId, editionId),
        eq(votes.votantId, votantId),
        eq(votes.categorieId, categorieId),
        eq(votes.jourVote, jour),
        eq(votes.etat, 'valide'),
      ),
    )
    .limit(1);
  return Boolean(ligne);
}

async function votantParHash(telephoneHash: string) {
  const [v] = await db.select().from(votants).where(eq(votants.telephoneHash, telephoneHash)).limit(1);
  return v ?? null;
}

/** Étape 1 : contrôler, puis envoyer un code. Dans cet ordre, toujours. */
export async function demanderCode(entree: {
  slug: string;
  numeroSaisi: string;
  ip: string | null;
  empreinte: string | null;
  jetonCaptcha: string | null;
  forcerSms?: boolean;
}): Promise<SuccesDemande | SuccesVoteDirect | Echec> {
  const maintenant = horloge.maintenant();
  const fiche = await ficheParSlug(entree.slug);
  if (!fiche) return { ok: false, code: 'candidate_indisponible', message: MESSAGES.candidateRetiree };

  const [regles] = await db
    .select()
    .from(reglesDeVote)
    .where(eq(reglesDeVote.editionId, fiche.edition.id))
    .limit(1);
  if (!regles) return { ok: false, code: 'votes_fermes', message: MESSAGES.votesFermesPendantParcours };

  const numero = normaliserNumero(entree.numeroSaisi, '225', regles.indicatifsAutorises);
  if (!numero.ok) {
    const code = numero.erreur === 'indicatif_inconnu' ? 'indicatif_non_autorise' : 'numero_invalide';
    return {
      ok: false,
      code,
      message:
        numero.erreur === 'indicatif_inconnu' ? MESSAGES.indicatifNonAutorise : MESSAGES.numeroIncomplet,
    };
  }

  const ipTronquee = tronquerIp(entree.ip);
  const telephoneHash = hacherTelephone(numero.numero.e164);
  const votant = await votantParHash(telephoneHash);

  const refus = refusAvantEnvoi({
    edition: contexteEdition(fiche),
    participation: contexteParticipation(fiche),
    maintenant,
    indicatifAutorise: true,
    votantBloque: votant?.estBloque ?? false,
    dejaVoteAujourdhui: votant
      ? await dejaVoteAujourdhui(fiche.edition.id, votant.id, fiche.categorie.id, jourDeVote(maintenant))
      : false,
  });
  if (refus) return { ok: false, code: refus, message: MESSAGE_REFUS[refus](fiche.categorie.nom) };

  // Limitation de débit : par connexion, puis par numéro. Avant toute dépense.
  const parIp = await rateLimiter.consommer(
    `otp:ip:${ipTronquee ?? 'inconnue'}`,
    regles.plafondOtpParIpHeure,
    3600,
  );
  if (!parIp.autorise) return { ok: false, code: 'trop_de_demandes', message: MESSAGES.tropDeDemandes };

  const parNumero = await rateLimiter.consommer(`otp:num:${telephoneHash}`, 5, 3600);
  if (!parNumero.autorise) return { ok: false, code: 'trop_de_demandes', message: MESSAGES.tropDeDemandes };

  if (!(await captcha.verifier(entree.jetonCaptcha, entree.ip ?? undefined))) {
    return { ok: false, code: 'trop_de_demandes', message: MESSAGES.tropDeDemandes };
  }

  // Édition sans vérification par code : le numéro suffit à identifier la
  // votante, et c'est lui qui porte l'unicité. Aucun code n'est envoyé, donc
  // rien n'est dépensé — mais rien n'empêche non plus d'utiliser un numéro
  // qui n'est pas le sien. Ce réglage est fait pour la recette, pas pour une
  // finale dotée d'un million de francs (brief §6.1).
  if (!regles.exigeOtp) {
    const existant = await votantParHash(telephoneHash);
    const votantId =
      existant?.id ??
      (
        await db
          .insert(votants)
          .values({
            telephoneHash,
            telephone4: numero.numero.quatreDerniers,
            indicatifPays: numero.numero.indicatif,
          })
          .returning({ id: votants.id })
      )[0].id;

    const vote = await enregistrerVote({
      fiche,
      votantId,
      ip: entree.ip,
      empreinte: entree.empreinte,
      source: null,
      pays: numero.numero.indicatif === '225' ? 'CI' : null,
    });

    return vote.ok ? { ...vote, voteDirect: true } : vote;
  }

  const code = genererCodeOtp();
  const canal: 'whatsapp' | 'sms' = entree.forcerSms ? 'sms' : regles.canalOtpPrimaire;
  const expireLe = new Date(maintenant.getTime() + regles.validiteCodeSecondes * 1000);

  const [demande] = await db
    .insert(otpDemandes)
    .values({
      telephoneHash,
      participationId: fiche.participationId,
      categorieId: fiche.categorie.id,
      codeHash: 'a-definir',
      canal,
      expireLe,
      ipTronquee,
      empreinteAppareil: entree.empreinte,
    })
    .returning({ id: otpDemandes.id });

  // Le code est lié à sa demande : un code volé ne sert nulle part ailleurs.
  await db
    .update(otpDemandes)
    .set({ codeHash: hacherCode(code, demande.id) })
    .where(eq(otpDemandes.id, demande.id));

  let envoi = await otpSender.envoyer({
    e164: numero.numero.e164,
    code,
    canal,
    prenomCandidate: fiche.prenom,
  });

  // Repli : si WhatsApp n'aboutit pas, on tente le SMS une fois.
  if (!envoi.envoye && canal === 'whatsapp') {
    envoi = await otpSender.envoyer({
      e164: numero.numero.e164,
      code,
      canal: regles.canalOtpRepli,
      prenomCandidate: fiche.prenom,
    });
    if (envoi.envoye) {
      await db
        .update(otpDemandes)
        .set({ canal: regles.canalOtpRepli })
        .where(eq(otpDemandes.id, demande.id));
    }
  }

  if (!envoi.envoye) {
    return { ok: false, code: 'erreur_technique', message: MESSAGES.serviceIndisponible };
  }

  await journaliser('otp.demande', { participation: fiche.participationId, canal: envoi.canal }, 'votant', ipTronquee);

  return {
    ok: true,
    demandeId: demande.id,
    canal: envoi.canal,
    numeroMasque: masquerNumero(numero.numero.e164),
  };
}

/** Enregistre le vote. Partagé par la validation du code et par le vote direct
 *  en session : l'unicité est arbitrée par la base, pas ici. */
async function enregistrerVote(entree: {
  fiche: NonNullable<Awaited<ReturnType<typeof ficheParSlug>>>;
  votantId: string;
  ip: string | null;
  empreinte: string | null;
  source: string | null;
  pays: string | null;
}): Promise<SuccesVote | Echec> {
  const maintenant = horloge.maintenant();
  const ipTronquee = tronquerIp(entree.ip);

  try {
    await db.insert(votes).values({
      editionId: entree.fiche.edition.id,
      participationId: entree.fiche.participationId,
      categorieId: entree.fiche.categorie.id,
      votantId: entree.votantId,
      jourVote: jourDeVote(maintenant),
      creeLe: maintenant,
      canalSource: entree.source,
      pays: entree.pays,
      ipTronquee,
      empreinteAppareil: entree.empreinte,
    });
  } catch (e) {
    const message = detailSql(e);
    if (message.includes('votes_unicite')) {
      return {
        ok: false,
        code: 'deja_vote',
        message: MESSAGES.dejaVoteCategorie(entree.fiche.categorie.nom),
      };
    }
    if (message.includes('votes_fermes') || message.includes('hors_fenetre_de_vote')) {
      return { ok: false, code: 'votes_fermes', message: MESSAGES.votesFermesPendantParcours };
    }
    return { ok: false, code: 'erreur_technique', message: MESSAGES.serviceIndisponible };
  }

  await db
    .update(votants)
    .set({ derniereVerifLe: maintenant, nbVotesTotal: raw`${votants.nbVotesTotal} + 1` })
    .where(eq(votants.id, entree.votantId));

  await db.execute(raw`
    insert into compteurs_votes (participation_id, votes_valides, maj_le)
    values (${entree.fiche.participationId}, 1, now())
    on conflict (participation_id)
    do update set votes_valides = compteurs_votes.votes_valides + 1, maj_le = now()`);

  await journaliser(
    'vote.cree',
    { participation: entree.fiche.participationId, categorie: entree.fiche.categorie.code },
    'votant',
    ipTronquee,
  );

  const [regles] = await db
    .select({ duree: reglesDeVote.dureeSessionJours })
    .from(reglesDeVote)
    .where(eq(reglesDeVote.editionId, entree.fiche.edition.id))
    .limit(1);

  return {
    ok: true,
    prenom: entree.fiche.prenom,
    slug: entree.fiche.slug,
    votantId: entree.votantId,
    dureeSessionJours: regles?.duree ?? 30,
    autreCategorie: await autreCategorieDisponible(
      entree.fiche.edition.id,
      entree.votantId,
      entree.fiche.categorie.id,
      jourDeVote(maintenant),
    ),
  };
}

/** « Ton vote Diplômée est encore disponible » : l'invitation qui double le
 *  nombre de votes par personne. */
async function autreCategorieDisponible(
  editionId: string,
  votantId: string,
  categorieVotee: string,
  jour: string,
) {
  const autres = await db.execute<{ id: string; code: string; nom: string }>(raw`
    select c.id, c.code, c.nom from categories c
    where c.edition_id = ${editionId} and c.id <> ${categorieVotee}
      and not exists (
        select 1 from votes v
        where v.edition_id = ${editionId} and v.votant_id = ${votantId}
          and v.categorie_id = c.id and v.jour_vote = ${jour} and v.etat = 'valide')
    order by c.ordre limit 1`);
  const ligne = autres[0];
  return ligne ? { nom: ligne.nom, code: ligne.code } : null;
}

/** Étape 2 : valider le code et enregistrer le vote. */
export async function confirmerCode(entree: {
  demandeId: string;
  code: string;
  slug: string;
  ip: string | null;
  empreinte: string | null;
  source: string | null;
}): Promise<SuccesVote | Echec> {
  const maintenant = horloge.maintenant();
  const fiche = await ficheParSlug(entree.slug);
  if (!fiche) return { ok: false, code: 'candidate_indisponible', message: MESSAGES.candidateRetiree };

  const [demande] = await db
    .select()
    .from(otpDemandes)
    .where(eq(otpDemandes.id, entree.demandeId))
    .limit(1);
  if (!demande) return { ok: false, code: 'intention_inconnue', message: MESSAGES.serviceIndisponible };

  const [regles] = await db
    .select()
    .from(reglesDeVote)
    .where(eq(reglesDeVote.editionId, fiche.edition.id))
    .limit(1);
  const tentativesMax = regles?.tentativesCodeMax ?? 3;

  const etat = etatDuCode(demande, tentativesMax, maintenant);
  if (etat === 'expire') return { ok: false, code: 'code_expire', message: MESSAGES.codeExpire };
  if (etat === 'tentatives_epuisees')
    return { ok: false, code: 'code_epuise', message: MESSAGES.codeEpuise };
  if (etat === 'deja_consomme') {
    // Idempotence : le code a déjà servi. Le vote existe, on ne le crée pas deux fois.
    return {
      ok: false,
      code: 'deja_vote',
      message: MESSAGES.dejaVoteCategorie(fiche.categorie.nom),
    };
  }

  if (!codeCorrespond(entree.code, demande.id, demande.codeHash)) {
    const [apres] = await db
      .update(otpDemandes)
      .set({ tentatives: demande.tentatives + 1 })
      .where(eq(otpDemandes.id, demande.id))
      .returning({ tentatives: otpDemandes.tentatives });
    const restants = Math.max(0, tentativesMax - (apres?.tentatives ?? tentativesMax));
    return {
      ok: false,
      code: restants === 0 ? 'code_epuise' : 'code_faux',
      message: restants === 0 ? MESSAGES.codeEpuise : MESSAGES.codeFaux(restants),
      essaisRestants: restants,
    };
  }

  // Consommation unique du jeton d'intention : c'est elle qui rend le double
  // appui inoffensif.
  const consomme = await db
    .update(otpDemandes)
    .set({ valideLe: maintenant })
    .where(and(eq(otpDemandes.id, demande.id), raw`${otpDemandes.valideLe} is null`))
    .returning({ id: otpDemandes.id });
  if (consomme.length === 0) {
    return { ok: false, code: 'deja_vote', message: MESSAGES.dejaVoteCategorie(fiche.categorie.nom) };
  }

  const votantExistant = await votantParHash(demande.telephoneHash);
  const votantId =
    votantExistant?.id ??
    (
      await db
        .insert(votants)
        .values({
          telephoneHash: demande.telephoneHash,
          telephone4: null,
          indicatifPays: null,
        })
        .returning({ id: votants.id })
    )[0].id;

  return enregistrerVote({
    fiche,
    votantId,
    ip: entree.ip,
    empreinte: entree.empreinte,
    source: entree.source,
    pays: null,
  });
}

/** Vote en un appui, quand le numéro est déjà vérifié dans les 30 jours. */
export async function voterAvecSession(entree: {
  slug: string;
  votantId: string;
  ip: string | null;
  empreinte: string | null;
  source: string | null;
}): Promise<SuccesVote | Echec> {
  const fiche = await ficheParSlug(entree.slug);
  if (!fiche) return { ok: false, code: 'candidate_indisponible', message: MESSAGES.candidateRetiree };

  const [votant] = await db.select().from(votants).where(eq(votants.id, entree.votantId)).limit(1);
  if (!votant) return { ok: false, code: 'intention_inconnue', message: MESSAGES.serviceIndisponible };

  const refus = refusAvantEnvoi({
    edition: contexteEdition(fiche),
    participation: contexteParticipation(fiche),
    maintenant: horloge.maintenant(),
    indicatifAutorise: true,
    votantBloque: votant.estBloque,
    dejaVoteAujourdhui: await dejaVoteAujourdhui(
      fiche.edition.id,
      votant.id,
      fiche.categorie.id,
      jourDeVote(horloge.maintenant()),
    ),
  });
  if (refus) return { ok: false, code: refus, message: MESSAGE_REFUS[refus](fiche.categorie.nom) };

  return enregistrerVote({
    fiche,
    votantId: votant.id,
    ip: entree.ip,
    empreinte: entree.empreinte,
    source: entree.source,
    pays: null,
  });
}

/** État du bouton pour un visiteur donné : appelé par l'îlot client après
 *  hydratation, pour que la page elle-même reste en cache. */
export async function etatPourVotant(slug: string, votantId: string | null) {
  const fiche = await ficheParSlug(slug);
  if (!fiche) return { connu: false as const };

  const dejaVote = votantId
    ? await dejaVoteAujourdhui(
        fiche.edition.id,
        votantId,
        fiche.categorie.id,
        jourDeVote(horloge.maintenant()),
      )
    : false;

  return {
    connu: true as const,
    sessionVerifiee: Boolean(votantId),
    dejaVote,
    categorie: fiche.categorie.nom,
  };
}

/** Prénom et slug depuis un identifiant de participation : utilisé par les
 *  pages du parcours sans JavaScript. */
export async function candidateDeLaParticipation(participationId: string) {
  const [ligne] = await db
    .select({ prenom: candidates.prenom, slug: candidates.slug })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .where(eq(participations.id, participationId))
    .limit(1);
  return ligne ?? null;
}
