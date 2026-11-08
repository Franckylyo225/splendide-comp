# Splendide Compétition — instructions de dépôt

Site de **Splendide Compétition**, la compétition commerciale féminine portée par **Gouli & Co** (Côte d'Ivoire). Le cœur du site est la **finale digitale** : une fiche par finaliste, sa vidéo de vente, et un vote gratuit vérifié par un code reçu sur WhatsApp.

## À lire avant de coder

| Besoin | Fichier |
| --- | --- |
| Règles métier, parcours, microcopie, conformité | `docs/DESIGN_BRIEF.md` — **source de vérité fonctionnelle** |
| Architecture technique, adaptateurs, chemin du vote | `docs/ARCHITECTURE.md` |
| Lots, calendrier, jalons, périmètre | `docs/PLAN_DEV.md` |
| Tables, champs, contraintes PostgreSQL | `docs/data-model.md` |
| Arborescence et routes | `docs/sitemap.mmd` |
| **Tout ce qui concerne l'interface** | `design/CLAUDE.md`, puis `design/docs/SCREENS.md` et `design/docs/COMPONENTS.md` |

`design/` est le dossier du designer, en **lecture seule** : captures, HTML rendu, sources de maquette, tokens, polices, logos. On n'y écrit pas.

## Règles du dépôt

- **Français partout** : code, commentaires, messages de commit, noms de tables et d'énumérations. Tutoiement pour le grand public et les candidates, vouvoiement pour les partenaires, le jury et le back-office.
- **Rien de métier en dur.** Zones, catégories, prix, pondérations, règles de vote, textes de phase : en base. Un `[date]` ou `[Montant]` de maquette est une donnée, et un champ vide masque son bloc.
- **Aucun appel externe hors de `src/lib/adapters/`.** Vérifié par `pnpm verif-adapters`. C'est ce qui permet de tout faire tourner en local sans aucun compte.
- **Le métier n'importe jamais React.** Dépendances : `app → modules → db/lib`. `ui` ne connaît pas `db`.
- **L'unicité du vote est garantie par la base**, par un index unique partiel, jamais par du code applicatif. Les votes ne sont jamais supprimés, seulement invalidés avec motif. Le journal d'audit est en ajout seul, chaîné par hachage.
- **Le vote fonctionne sans JavaScript.** Le bouton Voter est un lien vers une page de saisie, que le script transforme en modale.
- **Un écran n'est fini qu'à 360 px.** Les maquettes sont à 1440 px ; la recette mobile fait partie de l'étape.
- **Accessibilité AA** : vrais `<button>`, `<a>`, `<label>`, cibles ≥ 44 px (48 px sur les pages candidates), focus visible, icône toujours accompagnée d'un mot, jamais de texte courant sous 16 px.
- Les couleurs et les tailles viennent des tokens (`design/tokens/`). Ne jamais écrire un hex en dur dans un composant.

## Commandes

```bash
pnpm dev            # développement, http://localhost:3000
pnpm verif          # typecheck + lint + tests + règle des adaptateurs
pnpm test           # tests de domaine (Vitest)
pnpm e2e            # parcours (Playwright, mobile + ordinateur)
pnpm build          # production
pnpm budget         # budget de performance par route, échoue si dépassé
pnpm db:migrate     # migrations SQL
pnpm db:reset       # vide la base locale et rejoue les migrations
pnpm db:seed        # jeu de données (--reel pour les dates du 20 janvier 2027)
pnpm db:test        # crée et migre la base splendide_test
pnpm verif-audit    # vérifie la chaîne de hachage du journal d'audit
```

## État d'avancement

- **Lot 0 — socle : fait.** Next 15.5 + TypeScript strict, Tailwind 3 branché sur le preset du design, polices Anton et Inter servies localement, PostgreSQL 16 local, Vitest, Playwright, budget de performance, règle des adaptateurs. Page vivante du design system : `/socle`.
- **Lot 1 — modèle de données et socle métier : fait.** 25 tables Drizzle, migrations SQL écrites à la main (index unique partiel des votes, fonction d'audit chaînée, déclencheurs de fenêtre de vote et de notes définitives, révocations de droits), 8 adaptateurs, normalisation E.164, hachage des numéros, jeu de données des trois éditions, `Header` et `Footer`. 64 tests Vitest dont 23 d'intégration, 14 parcours Playwright.
- **Lot 2 — parcours de vote : fait.** Fiche candidate pré-rendue, liste des finalistes filtrable, modale de vote en trois étapes, parcours complet **sans JavaScript**, trois routes JSON, session votant de 30 jours, limitation de débit, journal d'audit à chaque vote, aperçu social généré. 14 parcours Playwright, dont les dix scénarios obligatoires.
- **Lot 3 — site public : fait.** Accueil à six phases piloté par la base, Le concept, L'édition, Contact, quatre pages légales, palmarès et archives sur les données réelles. Plus aucun lien de navigation en 404. 52 parcours Playwright.
- **Lot 4 — espace jury : fait.** Connexion par lien d'invitation à usage unique, session glissante de 2 h tenue par le middleware, liste filtrée par catégories affectées, grille de six critères avec brouillon automatique, validation définitive en deux temps, récapitulatif imprimable, script de relance. Cloisonnement vérifié par un test qui forge l'URL d'une finaliste non affectée.
- **Lot 5 — back-office : en grande partie fait.** Connexion mot de passe + second facteur, tableau de bord avec interrupteur des votes, votes et anomalies avec invalidation motivée et export CSV, calcul et publication des résultats, paramètres d'édition, jury, candidates. **Restent l'assistant de lancement d'une nouvelle édition (11 étapes) et la séquence de clôture (8 étapes)** : ils servent en février, pas en janvier.
- **Lot 6 — partenaires, archives, actualités, candidater** : après la finale.

### Ce qu'il faut savoir avant de toucher au vote

- L'unicité est portée par l'index `votes_unicite` (partiel, `where etat = 'valide'`). Ne la réimplémentez pas en TypeScript : attrapez la violation et renvoyez « déjà voté ».
- Un vote hors fenêtre ou hors phase est refusé par le déclencheur `votes_fenetre`. Le jeu de données et les tests le contournent explicitement par `set local splendide.ignorer_fenetre = 'on'`.
- Le journal d'audit ne s'écrit que par `select audit_append(...)` : le rôle applicatif n'a ni INSERT, ni UPDATE, ni DELETE dessus.
- Par défaut, `pnpm db:seed` ouvre la fenêtre de vote **maintenant**, pour que le parcours soit développable. `--reel` pose le 20 janvier 2027.
- En développement, le code de vote s'affiche dans le terminal et s'écrit dans `.dev/otp.log`. Les tests le lisent là.
- Les fonctions mises en cache (`unstable_cache`) renvoient des **chaînes ISO**, jamais des `Date` : le cache sérialise en JSON. Réhydratez avec `contexteEdition()` / `contexteParticipation()`.
- Une erreur PostgreSQL remontée par Drizzle a son vrai message dans `e.cause` : utilisez `detailSql()` plutôt que `e.message`.
- Les textes du bandeau d'accueil vivent dans `contenus` (type `texte_phase`, un par phase), pas dans le code. Le code ne porte qu'un repli neutre.
- Le règlement des votes est **composé à partir de `regles_de_vote`** : changer une limite en back-office change le texte publié. Ne jamais y écrire une règle en dur.
- Un cookie ne peut pas être posé pendant le rendu d'une page : la session glissante du jury est renouvelée dans `src/middleware.ts`. Le middleware tourne sur Edge, donc il n'importe que `modules/jury/jeton-session.ts` (jose seulement, jamais `node:crypto`).
- Toute écriture du back-office qui change l'affichage public appelle `invaliderEdition()` : sans cela, l'équipe changerait la phase et ne verrait rien bouger pendant une minute.
- Une note verrouillée ne se déverrouille pas, même par un administrateur : le déclencheur `notes_definitives` l'interdit. C'est voulu.
- Le bandeau de l'accueil porte le portrait détouré de `public/accueil/` et un halo rose en dégradés CSS. Le dégradé reste sombre à gauche, là où se trouve le texte : le contraste du titre ne dépend jamais de l'image. `scripts/preparer-photo.mjs` rogne un détourage sur son sujet et le réencode en WebP avec transparence.
- Attention aux points de rupture : le preset du design définit `md` à **1024 px** (et `sm` à 768), pas les valeurs par défaut de Tailwind.
- Les pages secondaires ouvrent toutes sur `PageHero` : photo pleine largeur, voile, fil d'Ariane, pilule rose, titre Anton dont la dernière ligne passe en rose. Référence : artboard « PageHero » du canevas de design. Les finalistes et les pages légales gardent leur en-tête clair, comme la maquette.
- Tant qu'une photo manque, le bandeau affiche un fond hachuré et, **en développement seulement**, le descriptif de la photo attendue. Fournir la photo = renseigner `photoUrl`.
- Les logos des partenaires sont dans `public/partenaires/`, découpés de la planche fournie par Gouli & Co (`scripts/decouper-logos.mjs` refait l'opération). Ils ont un fond blanc : sur le fond nuit du pied de page, ils ont besoin de leur propre tuile blanche.
- **Recette simplifiée, en cours.** Le code de vote (`regles_de_vote.exige_otp`) et le second facteur du back-office (`utilisateurs.deux_facteurs_actif`) sont **désactivés**. Le tableau de bord l'affiche en permanence. `pnpm db:seed --securise` rallume les deux ; ils doivent l'être avant l'ouverture des votes. Les parcours de test posent eux-mêmes le réglage dont ils ont besoin et le remettent ensuite.
- Les actions irréversibles exigent la saisie d'un mot : `CLOTURER` pour fermer les votes ou clore la notation, `PUBLIER` pour proclamer.
- `pnpm budget` construit dans `.next-budget/` : sinon il écrase le `.next` du serveur de développement, qui tombe en plein travail.
- `pnpm e2e` lance son propre serveur sur le port 3010 avec `CACHE_TTL=1` : il ne touche pas au `pnpm dev` de la personne. La suite est sérialisée (`workers: 1`) parce que plusieurs fichiers écrivent dans la même base.

Next.js reste en **15.5.x** pendant toute la préparation de la finale : la version 16 renomme `middleware.ts` en `proxy.ts` et remplace `unstable_cache` par `use cache`, deux API sur lesquelles repose la stratégie de cache. Migration prévue après la finale, avec le codemod officiel.
