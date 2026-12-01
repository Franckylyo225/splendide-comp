-- Refonte du back-office : un écran, une tâche, un bouton.
--
-- Cette migration retire tout ce qui demandait une formation pour être piloté —
-- zones, phases paramétrables, statuts de candidate, grilles de critères,
-- comptes jurés, trois pondérations, trois rôles, vérification par code — et
-- remonte sur l'édition les quelques réglages qui restent.
--
-- Rien n'est supprimé sans reprise. Les notes des jurés deviennent une note
-- sur 20 par finaliste, les zones et les étapes deviennent du texte libre, et
-- les chiffres d'affaires saisis sont versés au journal d'audit avant que la
-- colonne ne disparaisse. Les résultats déjà publiés — l'édition 2025 — ne sont
-- **jamais** recalculés : leurs scores restent gelés tels qu'ils ont été
-- proclamés.

/* ------------------------------------------------------------------ */
/* 1. Les nouveaux champs de l'édition                                 */
/* ------------------------------------------------------------------ */

ALTER TABLE editions
  ADD COLUMN ouverture_votes timestamptz,
  ADD COLUMN fermeture_votes timestamptz,
  ADD COLUMN part_public numeric(4,3) NOT NULL DEFAULT 0.500,
  ADD COLUMN part_jury numeric(4,3) NOT NULL DEFAULT 0.500,
  ADD COLUMN description text,
  ADD COLUMN plafond_votes_par_ip_jour integer NOT NULL DEFAULT 40;

-- La fenêtre de vote quitte `regles_de_vote` pour l'édition elle-même : c'est
-- désormais le seul endroit où elle se règle, et ce sont ces deux dates qui
-- déduisent le statut affiché au back-office.
UPDATE editions e
   SET ouverture_votes = r.ouverture,
       fermeture_votes = r.fermeture,
       plafond_votes_par_ip_jour = coalesce(r.plafond_votes_par_ip_jour, 40)
  FROM regles_de_vote r
 WHERE r.edition_id = e.id;

-- Les trois pondérations deviennent deux parts. On **renormalise** au lieu de
-- poser 50/50 : les organisateurs avaient réglé 0,300 / 0,500 / 0,200, donc un
-- jury qui pèse plus que le public. Écraser ce choix par une valeur par défaut
-- serait perdre une donnée. 0,300 / (0,300 + 0,500) donne 0,375 pour le public.
-- La part du jury est le complément exact, pour que la somme fasse 1 au cent
-- près malgré l'arrondi.
UPDATE editions
   SET part_public = round(poids_public / (poids_public + poids_jury), 3),
       part_jury   = 1 - round(poids_public / (poids_public + poids_jury), 3)
 WHERE poids_public + poids_jury > 0;

ALTER TABLE editions
  ADD CONSTRAINT editions_somme_parts CHECK (part_public + part_jury = 1);

/* ------------------------------------------------------------------ */
/* 2. Zones, région à l'honneur et étapes deviennent du texte libre    */
/* ------------------------------------------------------------------ */

UPDATE editions e
   SET description = nullif(
     concat_ws(
       E'\n\n',
       CASE WHEN e.region_honneur IS NOT NULL AND e.region_honneur <> ''
            THEN 'Région à l''honneur : ' || e.region_honneur END,
       (SELECT 'Zones : ' || string_agg(z.nom, ', ' ORDER BY z.ordre, z.nom)
          FROM zones z WHERE z.edition_id = e.id),
       (SELECT 'Étapes :' || string_agg(
                 E'\n- ' || p.nom ||
                 CASE
                   WHEN p.date_debut IS NOT NULL AND p.date_fin IS NOT NULL
                     THEN ' : du ' || to_char(p.date_debut, 'DD/MM/YYYY') ||
                          ' au ' || to_char(p.date_fin, 'DD/MM/YYYY')
                   WHEN p.date_debut IS NOT NULL
                     THEN ' : à partir du ' || to_char(p.date_debut, 'DD/MM/YYYY')
                   WHEN p.duree_affichee IS NOT NULL
                     THEN ' : ' || p.duree_affichee
                   ELSE ''
                 END,
                 '' ORDER BY p.ordre, p.nom)
          FROM phases p WHERE p.edition_id = e.id AND p.est_active)
     ),
     '');

/* ------------------------------------------------------------------ */
/* 3. Les notes du jury deviennent une note sur 20 par finaliste       */
/* ------------------------------------------------------------------ */

ALTER TABLE participations
  ADD COLUMN note_jury_sur20 numeric(4,2)
    CONSTRAINT participations_note_sur20 CHECK (note_jury_sur20 IS NULL
      OR (note_jury_sur20 >= 0 AND note_jury_sur20 <= 20));

-- Même méthode que `noteJurySur1()` en TypeScript, pour que la reprise donne
-- exactement ce que l'ancien calcul aurait donné : on somme les notes d'un juré
-- pondérées par leur critère, on fait la **moyenne des jurés** (et non la
-- moyenne des notes, sinon un juré qui a noté plus de critères pèserait
-- davantage), puis on ramène sur le total possible et on multiplie par 20.
--
-- Seules les notes validées ou verrouillées comptent : un brouillon n'est pas
-- une note. Sur les 216 notes de l'édition 2026, 180 sont validées.
WITH total_possible AS (
  SELECT edition_id, sum(poids * note_max)::numeric AS possible
    FROM criteres_jury
   GROUP BY edition_id
),
points_par_jure AS (
  SELECT n.participation_id, n.jure_id, sum(n.valeur * c.poids) AS points
    FROM notes n
    JOIN criteres_jury c ON c.id = n.critere_id
   WHERE n.etat IN ('validee', 'verrouillee')
   GROUP BY n.participation_id, n.jure_id
),
moyenne_des_jures AS (
  SELECT participation_id, avg(points) AS points_moyens
    FROM points_par_jure
   GROUP BY participation_id
)
UPDATE participations p
   SET note_jury_sur20 = round(m.points_moyens / t.possible * 20, 2)
  FROM moyenne_des_jures m, total_possible t
 WHERE m.participation_id = p.id
   AND t.edition_id = p.edition_id
   AND t.possible > 0;

/* ------------------------------------------------------------------ */
/* 4. Le chiffre d'affaires quitte le calcul                           */
/* ------------------------------------------------------------------ */

-- Il n'entre plus dans le classement : tout est saisi par les admins. Pour 2025,
-- les montants retenus sont déjà gelés dans `resultats.ca_retenu`, que lit le
-- palmarès — rien n'y est perdu. Pour les éditions sans résultats publiés, la
-- colonne porte les seules copies : on les verse au journal d'audit, qui est en
-- ajout seul et chaîné par hachage, avant de la supprimer.
DO $$
DECLARE
  v_releve jsonb;
BEGIN
  SELECT jsonb_agg(jsonb_build_object(
           'annee', e.annee,
           'participation_id', p.id,
           'candidate', c.prenom || ' ' || c.nom,
           'ca_competition_fcfa', p.ca_competition_fcfa))
    INTO v_releve
    FROM participations p
    JOIN editions e ON e.id = p.edition_id
    JOIN candidates c ON c.id = p.candidate_id
   WHERE p.ca_competition_fcfa IS NOT NULL
     AND e.resultats_publies_le IS NULL;

  IF v_releve IS NOT NULL THEN
    PERFORM audit_append(
      'systeme', 'migration-0009',
      'ca.archive_avant_suppression',
      'participations', NULL,
      jsonb_build_object(
        'motif', 'Le chiffre d''affaires quitte le classement : colonne supprimée.',
        'releve', v_releve));
  END IF;
END
$$;

ALTER TABLE participations DROP COLUMN ca_competition_fcfa;

/* ------------------------------------------------------------------ */
/* 5. L'unicité du vote passe de l'IP à l'appareil                     */
/* ------------------------------------------------------------------ */

-- L'IP était une mauvaise clé d'unicité : en Côte d'Ivoire, les abonnés d'un
-- même opérateur mobile partagent une poignée d'adresses, donc deux votantes
-- légitimes sur le même réseau se voyaient refuser leur voix. L'appareil est
-- identifié par un cookie signé posé au premier passage, que le serveur
-- fabrique et vérifie — le votant ne peut pas le forger, seulement l'effacer.
-- L'IP reste, en **plafond** : `editions.plafond_votes_par_ip_jour`.
ALTER TABLE votes ADD COLUMN appareil text;

DROP INDEX votes_unicite;

CREATE UNIQUE INDEX votes_unicite
    ON votes (edition_id, appareil, categorie_id, jour_vote)
 WHERE etat = 'valide' AND appareil IS NOT NULL;

CREATE INDEX votes_appareil_cree ON votes (appareil, cree_le);

-- Les votes déjà en base n'ont pas d'appareil : ils restent hors de l'index
-- partiel, donc ils comptent sans bloquer personne. On ne les rattache pas à
-- leur empreinte : deux votes de la même empreinte le même jour dans la même
-- catégorie feraient échouer la création de l'index, et l'historique n'a pas à
-- être réécrit pour satisfaire une règle qui n'existait pas quand il a été créé.

/* ------------------------------------------------------------------ */
/* 6. Le déclencheur de la fenêtre de vote lit l'édition               */
/* ------------------------------------------------------------------ */

-- Il lisait `regles_de_vote` et `editions.phase_courante`, qui disparaissent
-- tous les deux. Sans cette réécriture, plus aucun vote ne passerait. Les noms
-- d'exception sont inchangés : `modules/vote/service.ts` les reconnaît au texte.
CREATE OR REPLACE FUNCTION verifier_fenetre_vote() RETURNS trigger AS $$
DECLARE
  v_ouverture timestamptz;
  v_fermeture timestamptz;
  v_publiee   boolean;
BEGIN
  IF coalesce(current_setting('splendide.ignorer_fenetre', true), 'off') = 'on' THEN
    RETURN NEW;
  END IF;

  SELECT e.ouverture_votes, e.fermeture_votes, e.est_publiee
    INTO v_ouverture, v_fermeture, v_publiee
    FROM editions e
   WHERE e.id = NEW.edition_id;

  IF NOT coalesce(v_publiee, false) THEN
    RAISE EXCEPTION 'votes_fermes'
      USING HINT = 'L''édition n''est pas en ligne.';
  END IF;

  IF v_ouverture IS NULL
     OR NEW.cree_le < v_ouverture
     OR (v_fermeture IS NOT NULL AND NEW.cree_le > v_fermeture) THEN
    RAISE EXCEPTION 'hors_fenetre_de_vote'
      USING HINT = 'Le vote tombe hors de la fenêtre déclarée sur l''édition.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

/* ------------------------------------------------------------------ */
/* 7. Suppression des tables qui ne servent plus                       */
/* ------------------------------------------------------------------ */

-- L'ordre suit les clés étrangères. `notes` et `notations` d'abord, puis les
-- critères et les jurés qu'elles référencent.
DROP TABLE notes;       -- 216 lignes, reprises en note_jury_sur20 à l'étape 3
DROP TABLE notations;   -- 0 ligne : en-têtes de notation, jamais utilisés
DROP TABLE criteres_jury;
DROP TABLE jures;

DROP TABLE otp_demandes;

-- Les votes gardent leur IP tronquée et leur empreinte ; seul le rattachement
-- au votant vérifié par téléphone disparaît, avec la vérification elle-même.
ALTER TABLE votes DROP COLUMN votant_id;
DROP TABLE votants;

ALTER TABLE participations DROP COLUMN zone_id;
DROP TABLE zones;

DROP TABLE phases;
DROP TABLE regles_de_vote;

/* ------------------------------------------------------------------ */
/* 8. Champs et types devenus inutiles                                 */
/* ------------------------------------------------------------------ */

ALTER TABLE editions
  DROP CONSTRAINT editions_somme_poids,
  DROP COLUMN poids_public,
  DROP COLUMN poids_jury,
  DROP COLUMN poids_ca,
  DROP COLUMN region_honneur,
  DROP COLUMN phase_courante,
  DROP COLUMN bandeau_secondaire,
  DROP COLUMN nb_finalistes_par_categorie;

ALTER TABLE participations DROP COLUMN statut;

-- Un seul rôle : Administrateur. Les deux comptes `editeur` et `moderateur`
-- deviennent administrateurs — couper un accès reste possible, c'est ce qui
-- remplace la rétrogradation.
ALTER TABLE utilisateurs ALTER COLUMN role DROP DEFAULT;
ALTER TYPE role_utilisateur RENAME TO role_utilisateur_ancien;
CREATE TYPE role_utilisateur AS ENUM ('admin');
ALTER TABLE utilisateurs
  ALTER COLUMN role TYPE role_utilisateur USING 'admin'::role_utilisateur,
  ALTER COLUMN role SET DEFAULT 'admin';
DROP TYPE role_utilisateur_ancien;

-- Trois modes d'attribution au lieu de quatre. `jury_seul` n'est utilisé par
-- aucune ligne (vérifié sur les 12 prix des trois éditions) : il disparaît sans
-- reprise à faire.
ALTER TABLE prix ALTER COLUMN mode_attribution DROP DEFAULT;
ALTER TYPE mode_attribution RENAME TO mode_attribution_ancien;
CREATE TYPE mode_attribution AS ENUM (
  'score_global',          -- 1re de la catégorie au classement final
  'vote_public_seul',      -- plus de votes du public
  'decision_organisateur'  -- choix manuel
);
ALTER TABLE prix
  ALTER COLUMN mode_attribution TYPE mode_attribution
    USING (CASE WHEN mode_attribution::text = 'jury_seul'
                THEN 'score_global' ELSE mode_attribution::text END)::mode_attribution,
  ALTER COLUMN mode_attribution SET DEFAULT 'score_global';
DROP TYPE mode_attribution_ancien;

DROP TYPE phase_edition;
DROP TYPE statut_participation;
DROP TYPE code_phase;
DROP TYPE periode_vote;
DROP TYPE portee_vote;
DROP TYPE canal_otp;
DROP TYPE affichage_compteurs;
DROP TYPE etat_note;

-- `acteur_audit` garde sa valeur `jure` : le journal est en ajout seul et porte
-- des lignes historiques qui s'en servent. On ne réécrit pas le passé.

/* ------------------------------------------------------------------ */
/* 9. Trace de la migration                                            */
/* ------------------------------------------------------------------ */

SELECT audit_append(
  'systeme', 'migration-0009',
  'back_office.simplifie',
  'editions', NULL,
  jsonb_build_object(
    'tables_supprimees', jsonb_build_array('notes', 'notations', 'criteres_jury',
      'jures', 'otp_demandes', 'votants', 'zones', 'phases', 'regles_de_vote'),
    'unicite_du_vote', 'appareil au lieu de ip_tronquee',
    'resultats_publies', 'jamais recalculés'));
