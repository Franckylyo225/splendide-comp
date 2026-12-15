/** Tests d'intégration des garde-fous de la base.
 *
 *  Ce sont les règles sur lesquelles repose la crédibilité du concours : elles
 *  doivent être tenues par PostgreSQL, pas par du code applicatif qu'un oubli
 *  pourrait contourner. Chaque test s'exécute dans une transaction annulée.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { dansUneTransaction, editionDeTest, fermerTest } from './aide-tests';

afterAll(fermerTest);

const JOUR = '2027-01-20';
const DANS_LA_FENETRE = '2027-01-20T12:00:00Z';

describe('unicité du vote', () => {
  it('refuse un second vote du même appareil, même catégorie, même jour', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      const vote = () => sql`
        insert into votes (edition_id, participation_id, categorie_id, appareil, jour_vote, cree_le)
        values (${e.editionId}, ${e.participationId}, ${e.categorieAutodidacteId},
                ${e.appareil}, ${JOUR}, ${DANS_LA_FENETRE})`;

      await vote();
      await expect(vote()).rejects.toThrow(/votes_unicite/);
    });
  });

  it('refuse le vote du même appareil dans l’autre catégorie le même jour', async () => {
    // Le changement de règle du 15/12/2026 : une voix par jour, toutes
    // catégories confondues. Avant, ces deux insertions passaient toutes les
    // deux — c'est précisément ce qui donnait deux voix quotidiennes.
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      const [autre] = await sql`
        insert into candidates (prenom, nom, slug) values ('Christianne', 'Adjei', 'christianne-adjei-t')
        returning id`;
      const [participationDiplomee] = await sql`
        insert into participations (edition_id, candidate_id, categorie_id, publiee_le)
        values (${e.editionId}, ${autre.id}, ${e.categorieDiplomeeId}, now())
        returning id`;

      await sql`
        insert into votes (edition_id, participation_id, categorie_id, appareil, jour_vote, cree_le)
        values (${e.editionId}, ${e.participationId}, ${e.categorieAutodidacteId},
                ${e.appareil}, ${JOUR}, ${DANS_LA_FENETRE})`;

      await expect(
        sql`
          insert into votes (edition_id, participation_id, categorie_id, appareil, jour_vote, cree_le)
          values (${e.editionId}, ${participationDiplomee.id}, ${e.categorieDiplomeeId},
                  ${e.appareil}, ${JOUR}, ${DANS_LA_FENETRE})`,
      ).rejects.toThrow(/votes_unicite/);
    });
  });

  it('accepte deux appareils différents dans la même catégorie le même jour', async () => {
    // Le pendant du test précédent : la règle borne l'appareil, jamais la
    // catégorie. Deux personnes votent le même jour pour la même finaliste.
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      for (const appareil of [e.appareil, '11111111-2222-3333-4444-555555555555']) {
        await sql`
          insert into votes (edition_id, participation_id, categorie_id, appareil, jour_vote, cree_le)
          values (${e.editionId}, ${e.participationId}, ${e.categorieAutodidacteId},
                  ${appareil}, ${JOUR}, ${DANS_LA_FENETRE})`;
      }

      const [{ n }] = await sql`
        select count(*)::int as n from votes where participation_id = ${e.participationId}`;
      expect(n).toBe(2);
    });
  });

  it('accepte le vote du lendemain', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      for (const [jour, instant] of [
        [JOUR, DANS_LA_FENETRE],
        ['2027-01-21', '2027-01-21T08:00:00Z'],
      ]) {
        await sql`
          insert into votes (edition_id, participation_id, categorie_id, appareil, jour_vote, cree_le)
          values (${e.editionId}, ${e.participationId}, ${e.categorieAutodidacteId},
                  ${e.appareil}, ${jour}, ${instant})`;
      }
      const [{ n }] = await sql`select count(*)::int as n from votes where appareil = ${e.appareil}`;
      expect(n).toBe(2);
    });
  });

  it('un vote invalidé libère la place, sans disparaître de l’historique', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      const [premier] = await sql`
        insert into votes (edition_id, participation_id, categorie_id, appareil, jour_vote, cree_le)
        values (${e.editionId}, ${e.participationId}, ${e.categorieAutodidacteId},
                ${e.appareil}, ${JOUR}, ${DANS_LA_FENETRE}) returning id`;

      await sql`
        update votes set etat = 'invalide', invalide_le = now(),
                         motif_invalidation = 'numéro virtuel détecté'
        where id = ${premier.id}`;

      await sql`
        insert into votes (edition_id, participation_id, categorie_id, appareil, jour_vote, cree_le)
        values (${e.editionId}, ${e.participationId}, ${e.categorieAutodidacteId},
                ${e.appareil}, ${JOUR}, ${DANS_LA_FENETRE})`;

      const [{ total, valides }] = await sql`
        select count(*)::int as total,
               count(*) filter (where etat = 'valide')::int as valides
        from votes where appareil = ${e.appareil}`;
      expect(total).toBe(2);
      expect(valides).toBe(1);
    });
  });

  it('refuse une invalidation sans motif', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      const [v] = await sql`
        insert into votes (edition_id, participation_id, categorie_id, appareil, jour_vote, cree_le)
        values (${e.editionId}, ${e.participationId}, ${e.categorieAutodidacteId},
                ${e.appareil}, ${JOUR}, ${DANS_LA_FENETRE}) returning id`;
      await expect(
        sql`update votes set etat = 'invalide' where id = ${v.id}`,
      ).rejects.toThrow(/votes_invalidation_motivee/);
    });
  });
});

describe('fenêtre de vote', () => {
  it('refuse un vote avant l’ouverture', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      await expect(
        sql`insert into votes (edition_id, participation_id, categorie_id, appareil, jour_vote, cree_le)
            values (${e.editionId}, ${e.participationId}, ${e.categorieAutodidacteId},
                    ${e.appareil}, '2027-01-19', '2027-01-19T23:00:00Z')`,
      ).rejects.toThrow(/hors_fenetre_de_vote/);
    });
  });

  it('refuse un vote après la fermeture', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      await expect(
        sql`insert into votes (edition_id, participation_id, categorie_id, appareil, jour_vote, cree_le)
            values (${e.editionId}, ${e.participationId}, ${e.categorieAutodidacteId},
                    ${e.appareil}, '2027-02-04', '2027-02-04T10:00:00Z')`,
      ).rejects.toThrow(/hors_fenetre_de_vote/);
    });
  });

  it('refuse un vote quand l’édition n’est pas en ligne', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql, { estPubliee: false });
      await expect(
        sql`insert into votes (edition_id, participation_id, categorie_id, appareil, jour_vote, cree_le)
            values (${e.editionId}, ${e.participationId}, ${e.categorieAutodidacteId},
                    ${e.appareil}, ${JOUR}, ${DANS_LA_FENETRE})`,
      ).rejects.toThrow(/votes_fermes/);
    });
  });

  it('laisse le jeu de données reconstituer des votes passés avec l’échappatoire explicite', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql, { annee: 2025 });
      await sql`set local splendide.ignorer_fenetre = 'on'`;
      await sql`
        insert into votes (edition_id, participation_id, categorie_id, appareil, jour_vote, cree_le)
        values (${e.editionId}, ${e.participationId}, ${e.categorieAutodidacteId},
                ${e.appareil}, '2025-06-01', '2025-06-01T10:00:00Z')`;
      const [{ n }] = await sql`select count(*)::int as n from votes where edition_id = ${e.editionId}`;
      expect(n).toBe(1);
    });
  });
});

describe('journal d’audit', () => {
  it('chaîne les lignes et la chaîne se vérifie', async () => {
    await dansUneTransaction(async (sql) => {
      // Le journal n'est plus vierge : les migrations y laissent leur trace, et
      // c'est voulu. La transaction étant annulée, on repart d'une page blanche
      // sans rien perdre.
      await sql`delete from journal_audit`;
      await sql`select audit_append('systeme', null, 'votes.ouverts', 'edition', 'x')`;
      await sql`select audit_append('admin', 'awa', 'vote.cree', 'vote', 'y', '{"n":1}'::jsonb)`;
      await sql`select audit_append('admin', 'awa', 'resultats.publies')`;

      const lignes = await sql`select id, hash, hash_precedent from journal_audit order by id`;
      expect(lignes).toHaveLength(3);
      expect(lignes[0].hash_precedent).toBeNull();
      expect(lignes[1].hash_precedent).toBe(lignes[0].hash);
      expect(lignes[2].hash_precedent).toBe(lignes[1].hash);

      const [v] = await sql`select * from verifier_chaine_audit()`;
      expect(Number(v.lignes_verifiees)).toBe(3);
      expect(v.premiere_rupture).toBeNull();
    });
  });

  it('détecte une falsification rétroactive', async () => {
    await dansUneTransaction(async (sql) => {
      await sql`delete from journal_audit`;
      await sql`select audit_append('systeme', null, 'votes.ouverts')`;
      await sql`select audit_append('admin', 'awa', 'vote.invalide', 'vote', 'z')`;
      await sql`select audit_append('systeme', null, 'votes.clos')`;

      // Le propriétaire de la base peut encore écrire : c'est précisément ce que
      // la chaîne rend détectable.
      const [deuxieme] = await sql`select id from journal_audit order by id offset 1 limit 1`;
      await sql`update journal_audit set action = 'vote.cree' where id = ${deuxieme.id}`;

      const [v] = await sql`select * from verifier_chaine_audit()`;
      expect(Number(v.premiere_rupture)).toBe(Number(deuxieme.id));
    });
  });

  it('interdit au rôle applicatif d’écrire directement dans le journal', async () => {
    await dansUneTransaction(async (sql) => {
      await sql`set local role splendide_app`;
      await expect(
        sql`insert into journal_audit (acteur_type, action, hash)
            values ('admin', 'faux.evenement', 'deadbeef')`,
      ).rejects.toThrow(/permission denied|droit refusé/i);
    });
  });

  it('autorise le rôle applicatif à passer par la fonction d’ajout', async () => {
    await dansUneTransaction(async (sql) => {
      await sql`set local role splendide_app`;
      const [{ audit_append: hash }] = await sql`
        select audit_append('votant', null, 'vote.cree', 'vote', 'abc')`;
      expect(hash).toMatch(/^[0-9a-f]{64}$/);
    });
  });

  // Une erreur SQL avorte la transaction : chaque interdiction a donc son test.
  it('interdit au rôle applicatif de modifier une ligne', async () => {
    await dansUneTransaction(async (sql) => {
      await sql`select audit_append('systeme', null, 'votes.ouverts')`;
      await sql`set local role splendide_app`;
      await expect(sql`update journal_audit set action = 'autre'`).rejects.toThrow(
        /permission denied|droit refusé/i,
      );
    });
  });

  it('interdit au rôle applicatif d’effacer une ligne', async () => {
    await dansUneTransaction(async (sql) => {
      await sql`select audit_append('systeme', null, 'votes.ouverts')`;
      await sql`set local role splendide_app`;
      await expect(sql`delete from journal_audit`).rejects.toThrow(
        /permission denied|droit refusé/i,
      );
    });
  });
});

describe('note du jury', () => {
  // Une erreur SQL avorte la transaction : chaque refus a donc son test.
  it('refuse une note au-dessus de 20', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      await expect(
        sql`update participations set note_jury_sur20 = 21 where id = ${e.participationId}`,
      ).rejects.toThrow(/participations_note_sur20/);
    });
  });

  it('refuse une note négative', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      await expect(
        sql`update participations set note_jury_sur20 = -1 where id = ${e.participationId}`,
      ).rejects.toThrow(/participations_note_sur20/);
    });
  });

  it('accepte une note au centième, et l’absence de note', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      await sql`update participations set note_jury_sur20 = 16.75 where id = ${e.participationId}`;
      const [avec] = await sql`select note_jury_sur20 from participations where id = ${e.participationId}`;
      expect(Number(avec.note_jury_sur20)).toBe(16.75);

      // Pas encore notée : c'est un état normal, pas une erreur.
      await sql`update participations set note_jury_sur20 = null where id = ${e.participationId}`;
      const [sans] = await sql`select note_jury_sur20 from participations where id = ${e.participationId}`;
      expect(sans.note_jury_sur20).toBeNull();
    });
  });
});

describe('configuration de l’édition', () => {
  it('refuse deux parts dont la somme n’est pas 1', async () => {
    await dansUneTransaction(async (sql) => {
      await expect(
        sql`insert into editions (annee, libelle, slug, part_public, part_jury)
            values (2030, 'Édition 2030', '2030', 0.4, 0.5)`,
      ).rejects.toThrow(/editions_somme_parts/);
    });
  });

  it('accepte les deux parts quand elles font 100 %', async () => {
    await dansUneTransaction(async (sql) => {
      const [e] = await sql`
        insert into editions (annee, libelle, slug, part_public, part_jury)
        values (2031, 'Édition 2031', '2031', 0.375, 0.625) returning id`;
      expect(e.id).toBeTruthy();
    });
  });

  it('refuse une fenêtre de vote inversée', async () => {
    await dansUneTransaction(async (sql) => {
      // Sans ce refus, l'édition serait définitivement « Votes fermés », le
      // statut étant déduit de ces deux dates.
      await expect(
        sql`insert into editions (annee, libelle, slug, ouverture_votes, fermeture_votes)
            values (2032, 'Édition 2032', '2032', '2027-02-03', '2027-01-20')`,
      ).rejects.toThrow(/editions_fenetre_ordonnee/);
    });
  });

  it('refuse deux participations de la même candidate dans la même édition', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      await expect(
        sql`insert into participations (edition_id, candidate_id, categorie_id)
            values (${e.editionId}, ${e.candidateId}, ${e.categorieDiplomeeId})`,
      ).rejects.toThrow(/participations_edition_candidate/);
    });
  });

  it('refuse deux consentements du même type pour une participation', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      await sql`insert into consentements (participation_id, type, accorde)
                values (${e.participationId}, 'nom_photo', true)`;
      await expect(
        sql`insert into consentements (participation_id, type, accorde)
            values (${e.participationId}, 'nom_photo', false)`,
      ).rejects.toThrow(/consentements_participation_type/);
    });
  });
});

describe('résultats', () => {
  it('refuse de changer la lauréate d’un résultat publié', async () => {
    await dansUneTransaction(async (sql) => {
      const e = await editionDeTest(sql);
      const [p] = await sql`
        insert into prix (edition_id, nom, montant_fcfa) values (${e.editionId}, 'Meilleure Splendide', 1000000)
        returning id`;
      const [r] = await sql`
        insert into resultats (edition_id, prix_id, participation_id, rang, publie_le)
        values (${e.editionId}, ${p.id}, ${e.participationId}, 1, now()) returning id`;

      const [autre] = await sql`
        insert into candidates (prenom, nom, slug) values ('Grace', 'Diby', 'grace-diby-t') returning id`;
      const [participationAutre] = await sql`
        insert into participations (edition_id, candidate_id, categorie_id)
        values (${e.editionId}, ${autre.id}, ${e.categorieDiplomeeId}) returning id`;

      await expect(
        sql`update resultats set participation_id = ${participationAutre.id} where id = ${r.id}`,
      ).rejects.toThrow(/resultat_publie/);
    });
  });
});
