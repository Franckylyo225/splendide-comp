-- Garde-fous que Drizzle ne sait pas exprimer : journal en ajout seul chaîné par
-- hachage, fenêtre de vote, notes définitives, droits du rôle applicatif.
-- Référence : docs/ARCHITECTURE.md §6 et docs/data-model.md §5.

--> statement-breakpoint
-- ====================================================================
-- 1. Droits du rôle applicatif
-- ====================================================================
-- Le site lit et écrit les données métier, mais ne fait jamais de DDL.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO splendide_app;--> statement-breakpoint
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO splendide_app;--> statement-breakpoint

-- Le journal d'audit est en lecture seule pour l'application : la seule voie
-- d'écriture est la fonction audit_append(), qui calcule la chaîne de hachage.
-- Même un bug applicatif ne peut donc ni réécrire ni effacer une ligne.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON journal_audit FROM splendide_app;--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE ON journal_audit FROM PUBLIC;--> statement-breakpoint

--> statement-breakpoint
-- ====================================================================
-- 2. Journal d'audit chaîné
-- ====================================================================
-- Chaque ligne contient le hachage de la précédente. Toute modification
-- rétroactive casse la chaîne et devient détectable (brief §6.7).
-- Le verrou consultatif sérialise les écritures : sans lui, deux votes simultanés
-- liraient le même « précédent » et produiraient deux chaînes divergentes.
CREATE OR REPLACE FUNCTION audit_append(
  p_acteur_type acteur_audit,
  p_acteur_id   text,
  p_action      text,
  p_cible_type  text DEFAULT NULL,
  p_cible_id    text DEFAULT NULL,
  p_details     jsonb DEFAULT NULL,
  p_ip          inet DEFAULT NULL
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_precedent text;
  v_instant   timestamptz := clock_timestamp();
  v_charge    text;
  v_hash      text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('journal_audit'));

  SELECT hash INTO v_precedent FROM journal_audit ORDER BY id DESC LIMIT 1;

  -- Charge utile déterministe : même ordre, mêmes séparateurs, toujours.
  v_charge := concat_ws(
    '|',
    to_char(v_instant, 'YYYY-MM-DD"T"HH24:MI:SS.USOF'),
    p_acteur_type::text,
    coalesce(p_acteur_id, ''),
    p_action,
    coalesce(p_cible_type, ''),
    coalesce(p_cible_id, ''),
    coalesce(p_details::text, ''),
    coalesce(host(p_ip), '')
  );

  v_hash := encode(sha256(convert_to(v_charge || coalesce(v_precedent, ''), 'UTF8')), 'hex');

  INSERT INTO journal_audit (
    cree_le, acteur_type, acteur_id, action, cible_type, cible_id, details,
    ip_tronquee, hash_precedent, hash
  ) VALUES (
    v_instant, p_acteur_type, p_acteur_id, p_action, p_cible_type, p_cible_id, p_details,
    p_ip, v_precedent, v_hash
  );

  RETURN v_hash;
END;
$$;--> statement-breakpoint

GRANT EXECUTE ON FUNCTION audit_append(acteur_audit, text, text, text, text, jsonb, inet) TO splendide_app;--> statement-breakpoint

-- Recalcule la chaîne et renvoie la première ligne en rupture, s'il y en a une.
CREATE OR REPLACE FUNCTION verifier_chaine_audit()
RETURNS TABLE (lignes_verifiees bigint, premiere_rupture bigint)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  l           record;
  v_precedent text := NULL;
  v_charge    text;
  v_attendu   text;
  v_total     bigint := 0;
BEGIN
  premiere_rupture := NULL;
  FOR l IN SELECT * FROM journal_audit ORDER BY id ASC LOOP
    v_charge := concat_ws(
      '|',
      to_char(l.cree_le, 'YYYY-MM-DD"T"HH24:MI:SS.USOF'),
      l.acteur_type::text,
      coalesce(l.acteur_id, ''),
      l.action,
      coalesce(l.cible_type, ''),
      coalesce(l.cible_id, ''),
      coalesce(l.details::text, ''),
      coalesce(host(l.ip_tronquee), '')
    );
    v_attendu := encode(sha256(convert_to(v_charge || coalesce(v_precedent, ''), 'UTF8')), 'hex');

    IF l.hash <> v_attendu OR coalesce(l.hash_precedent, '') <> coalesce(v_precedent, '') THEN
      premiere_rupture := l.id;
      lignes_verifiees := v_total;
      RETURN NEXT;
      RETURN;
    END IF;

    v_precedent := l.hash;
    v_total := v_total + 1;
  END LOOP;

  lignes_verifiees := v_total;
  RETURN NEXT;
END;
$$;--> statement-breakpoint

GRANT EXECUTE ON FUNCTION verifier_chaine_audit() TO splendide_app;--> statement-breakpoint

--> statement-breakpoint
-- ====================================================================
-- 3. Fenêtre de vote
-- ====================================================================
-- Un vote ne peut pas exister hors de la fenêtre déclarée, ni si l'édition
-- n'est pas en phase « votes ouverts ». C'est la base qui tranche, pas l'écran.
-- Échappatoire : le jeu de données de développement et les tests posent
-- `SET LOCAL splendide.ignorer_fenetre = 'on'` pour fabriquer des votes passés.
CREATE OR REPLACE FUNCTION verifier_fenetre_vote() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_ouverture timestamptz;
  v_fermeture timestamptz;
  v_phase     phase_edition;
BEGIN
  IF coalesce(current_setting('splendide.ignorer_fenetre', true), 'off') = 'on' THEN
    RETURN NEW;
  END IF;

  SELECT r.ouverture, r.fermeture, e.phase_courante
    INTO v_ouverture, v_fermeture, v_phase
  FROM editions e
  LEFT JOIN regles_de_vote r ON r.edition_id = e.id
  WHERE e.id = NEW.edition_id;

  IF v_phase IS DISTINCT FROM 'votes_ouverts' THEN
    RAISE EXCEPTION 'votes_fermes'
      USING HINT = 'L''édition n''est pas en phase votes_ouverts.';
  END IF;

  IF v_ouverture IS NULL OR NEW.cree_le < v_ouverture
     OR (v_fermeture IS NOT NULL AND NEW.cree_le > v_fermeture) THEN
    RAISE EXCEPTION 'hors_fenetre_de_vote'
      USING HINT = 'Le vote tombe hors de la fenêtre déclarée dans regles_de_vote.';
  END IF;

  RETURN NEW;
END;
$$;--> statement-breakpoint

CREATE TRIGGER votes_fenetre
  BEFORE INSERT ON votes
  FOR EACH ROW EXECUTE FUNCTION verifier_fenetre_vote();--> statement-breakpoint

--> statement-breakpoint
-- ====================================================================
-- 4. Notes du jury : définitives après validation
-- ====================================================================
-- Après validation, plus aucune écriture, même par un administrateur.
-- Une correction exceptionnelle passe par une annulation motivée au journal.
CREATE OR REPLACE FUNCTION note_non_modifiable() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.etat <> 'brouillon' THEN
    RAISE EXCEPTION 'note_definitive'
      USING HINT = 'Cette note est validée ou verrouillée : elle ne peut plus être modifiée.';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint

CREATE TRIGGER notes_definitives
  BEFORE UPDATE ON notes
  FOR EACH ROW
  WHEN (OLD.etat <> 'brouillon' AND NEW.etat IS DISTINCT FROM 'verrouillee')
  EXECUTE FUNCTION note_non_modifiable();--> statement-breakpoint

--> statement-breakpoint
-- ====================================================================
-- 5. Horodatage de mise à jour
-- ====================================================================
CREATE OR REPLACE FUNCTION toucher_maj_le() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.maj_le := now();
  RETURN NEW;
END;
$$;--> statement-breakpoint

CREATE TRIGGER editions_maj_le BEFORE UPDATE ON editions
  FOR EACH ROW EXECUTE FUNCTION toucher_maj_le();--> statement-breakpoint
CREATE TRIGGER notes_maj_le BEFORE UPDATE ON notes
  FOR EACH ROW EXECUTE FUNCTION toucher_maj_le();--> statement-breakpoint
CREATE TRIGGER contenus_maj_le BEFORE UPDATE ON contenus
  FOR EACH ROW EXECUTE FUNCTION toucher_maj_le();--> statement-breakpoint

--> statement-breakpoint
-- ====================================================================
-- 6. Garde-fou d'intégrité des résultats
-- ====================================================================
-- Un résultat publié ne peut plus changer de lauréate : une correction passe
-- par une nouvelle ligne et une trace au journal.
CREATE OR REPLACE FUNCTION resultat_publie_non_modifiable() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.publie_le IS NOT NULL AND NEW.participation_id IS DISTINCT FROM OLD.participation_id THEN
    RAISE EXCEPTION 'resultat_publie'
      USING HINT = 'Ce résultat est publié : créez une nouvelle ligne au lieu de le modifier.';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint

CREATE TRIGGER resultats_publies BEFORE UPDATE ON resultats
  FOR EACH ROW EXECUTE FUNCTION resultat_publie_non_modifiable();
