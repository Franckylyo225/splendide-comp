-- Verrou de l'API REST automatique (Supabase / PostgREST).
--
-- Supabase publie le schéma `public` par une API REST, lisible avec la clé
-- `anon` — une clé faite pour vivre dans du code de navigateur, donc publique.
-- Sans ce verrou, n'importe qui connaissant l'URL du projet lirait
-- `utilisateurs` (empreintes de mots de passe), `votes`, `consentements` et le
-- `journal_audit`, et pourrait écrire dedans.
--
-- Le site ne passe **jamais** par cette API : il parle à PostgreSQL en direct,
-- avec le rôle `splendide_app`. Les rôles de l'API n'ont donc rien à y faire.
--
-- Trois verrous, parce qu'un seul se contourne :
--   1. aucun droit pour `anon` et `authenticated`, ni sur le schéma ni dessous ;
--   2. les droits par défaut de Supabase révoqués, sinon chaque table créée
--      ensuite par une migration leur serait re-donnée automatiquement ;
--   3. RLS activée sans aucune politique : même si un droit revenait, il ne
--      rendrait aucune ligne.
--
-- Sur une base locale, `anon` et `authenticated` n'existent pas : tout le bloc
-- est alors sans effet, et la migration reste rejouable partout.

DO $$
DECLARE
  r record;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    -- 1. Les droits déjà posés.
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON SCHEMA public FROM anon, authenticated;

    -- 2. Les droits que Supabase accorde d'office aux tables à venir.
    --    Ils sont posés par `postgres` et par `supabase_admin` : les deux.
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;

    --    Ceux de `supabase_admin` ne se touchent qu'en étant `supabase_admin`
    --    ou superutilisateur, et sur une base gérée `postgres` n'est ni l'un
    --    ni l'autre : la tentative est donc rattrapée, pas fatale.
    --
    --    Ce qu'on y perd est mince, et il faut le dire précisément : ces
    --    droits par défaut ne gouvernent que les tables créées **par**
    --    `supabase_admin`. Les nôtres sont créées par `postgres`, dont les
    --    droits par défaut viennent d'être révoqués juste au-dessus. Et une
    --    table qui échapperait quand même à la règle resterait muette :
    --    `anon` n'a aucune politique RLS, donc aucune ligne ne lui est
    --    visible, droit ou pas.
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_admin') THEN
      BEGIN
        ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
          REVOKE ALL ON TABLES FROM anon, authenticated;
        ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
          REVOKE ALL ON SEQUENCES FROM anon, authenticated;
      EXCEPTION
        WHEN insufficient_privilege THEN
          RAISE NOTICE
            'Droits par défaut de supabase_admin laissés tels quels : % n''a pas le droit de les changer. '
            'Sans effet sur nos tables, créées par le propriétaire de la base.', current_user;
      END;
    END IF;

    -- 3. RLS partout, avec **une** politique, pour le seul rôle du site.
    --
    --    RLS sans aucune politique ne bloque pas que l'API : elle bloque tout
    --    rôle non propriétaire, `splendide_app` compris — le site lirait zéro
    --    ligne, sans la moindre erreur. Mesuré, pas supposé.
    --
    --    BYPASSRLS serait l'autre réponse, mais c'est un attribut réservé au
    --    superutilisateur : il ne se pose pas sur une base gérée. Une
    --    politique nominative tient partout, et elle dit la règle à voix
    --    haute : seul `splendide_app` voit les lignes. `anon` n'a pas de
    --    politique, donc il ne verrait rien même si un droit lui revenait.
    --
    --    Les droits restent le vrai garde-fou : une politique n'accorde
    --    jamais un INSERT que le rôle n'a pas. Le journal d'audit demeure
    --    donc en lecture seule pour le site.
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'splendide_app') THEN
      FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public'
      LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
        EXECUTE format('DROP POLICY IF EXISTS site_splendide ON public.%I', r.tablename);
        EXECUTE format(
          'CREATE POLICY site_splendide ON public.%I TO splendide_app USING (true) WITH CHECK (true)',
          r.tablename);
      END LOOP;
    ELSE
      RAISE EXCEPTION 'Le rôle splendide_app doit exister avant ce verrou : '
        'activer RLS sans lui couperait le site. Lancez scripts/preparer-supabase.ts.';
    END IF;

    RAISE NOTICE 'API REST automatique verrouillée : anon et authenticated sans aucun droit.';
  ELSE
    RAISE NOTICE 'Base sans rôle anon : rien à verrouiller (base locale).';
  END IF;
END
$$;
