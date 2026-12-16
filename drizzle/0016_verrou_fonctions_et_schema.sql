-- Deuxième verrou de l'API REST automatique : les fonctions et le schéma.
--
-- La migration 0015 révoquait les droits « de anon et authenticated ». C'était
-- insuffisant, et la raison est une règle de PostgreSQL qu'on ne voit pas en
-- lisant les droits d'un rôle : **EXECUTE sur une fonction est accordé à
-- PUBLIC d'office**, comme USAGE sur le schéma public. Révoquer « de anon » ne
-- retire rien à ce que PUBLIC détient — et anon, comme tout rôle, est dans
-- PUBLIC.
--
-- Mesuré sur la base de production, pas supposé : après 0015, `anon` pouvait
-- encore exécuter les six fonctions du schéma, dont `audit_append`, qui est en
-- SECURITY DEFINER. Autrement dit, la clé publiable suffisait à appeler
-- `POST /rest/v1/rpc/audit_append` et à écrire dans le journal d'audit — la
-- seule table dont l'intégrité est censée être démontrable. Le chaînage aurait
-- tenu (chaque ligne enchaîne la précédente), mais n'importe qui aurait pu y
-- ajouter des lignes au nom de n'importe qui.
--
-- Trois mouvements, dans cet ordre, car le dernier redonne ce que les deux
-- premiers viennent d'enlever à tout le monde.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN

    -- 1. Les fonctions : plus rien pour PUBLIC, donc plus rien pour anon.
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM PUBLIC;

    -- 2. Le schéma : sans USAGE, un nom de table ne se résout même plus.
    --    Les rôles qui en ont besoin le détiennent nominativement — on le
    --    vérifie plutôt que de l'espérer, car retirer USAGE à PUBLIC sans
    --    l'avoir donné au site couperait le site.
    IF has_schema_privilege('splendide_app', 'public', 'USAGE') THEN
      REVOKE USAGE ON SCHEMA public FROM PUBLIC;
    ELSE
      RAISE EXCEPTION 'splendide_app n''a pas USAGE sur public : retirer le droit de PUBLIC couperait le site.';
    END IF;

    -- 3. Le site retrouve ce qu'il lui faut, et lui seul. `audit_append` est
    --    en SECURITY DEFINER : c'est par elle que le back-office écrit le
    --    journal, sans jamais détenir l'INSERT sur la table.
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO splendide_app;

    RAISE NOTICE 'Fonctions et schéma verrouillés : PUBLIC n''exécute plus rien, splendide_app seul.';
  ELSE
    RAISE NOTICE 'Base sans rôle anon : rien à verrouiller (base locale).';
  END IF;
END
$$;
