# PROGRESS — Splendide Compétition
Dernière mise à jour : 2026-12-01

## Objectif du projet
Site multi-éditions de **Splendide Compétition**, la compétition commerciale féminine portée par Gouli & Co (Côte d'Ivoire). Le cœur est la **finale digitale** : une fiche par finaliste avec sa vidéo de vente, et un vote public gratuit vérifié par code reçu sur WhatsApp. Autour : un espace jury privé et un back-office en français.
**Échéance qui commande tout : ouverture des votes le mercredi 20 janvier 2027**, mise en ligne votes fermés le 13 janvier.

## Stack et commandes
- **Stack** : Next.js 15.5.29 (App Router) · TypeScript strict · Tailwind 3 sur les tokens du design · PostgreSQL 16 + Drizzle, migrations SQL écrites à la main · Vitest · Playwright. Tout appel externe passe par `src/lib/adapters/`, donc le projet tourne en local **sans aucun compte externe**.
- **Lancer en local** : `pnpm install`, `cp .env.example .env.local`, `createdb splendide_dev`, `pnpm db:migrate`, `pnpm db:seed --demo`, `pnpm dev` → http://localhost:3000 (design system : `/socle`)
- **Tests / build** : `pnpm verif` (typecheck + lint + Vitest + règle des adaptateurs) · `pnpm e2e` (Playwright, port 3010, **exige `pnpm db:seed --demo`**) · `pnpm build` · `pnpm budget` (perf, build dans `.next-budget/`) · `pnpm verif-audit` (chaîne de hachage du journal)
- **Déploiement** : pas encore fait (lot 9). Cible : **Vercel + Neon**, bascule des 8 adaptateurs par variables d'environnement (`docs/ARCHITECTURE.md` §1).

## Architecture et fichiers clés
- `CLAUDE.md` — règles du dépôt et pièges connus, à lire avant de coder
- `docs/DESIGN_BRIEF.md` — brief fonctionnel, **source de vérité métier**
- `docs/PLAN_DEV.md` — lots, calendrier, jalons datés
- `docs/ARCHITECTURE.md` — adaptateurs, chemin d'écriture du vote, budget mesuré
- `design/CLAUDE.md`, `design/docs/SCREENS.md`, `design/docs/COMPONENTS.md` — tout ce qui concerne l'interface (dossier **en lecture seule**)
- `src/db/schema.ts` — 25 tables Drizzle
- `drizzle/0000` → `drizzle/0008` — migrations SQL (index unique partiel des votes, audit chaîné, déclencheurs)
- `src/modules/vote/{service,regles}.ts` — domaine du vote
- `src/modules/edition/{courante,accueil,etapes,modele}.ts` — cycle de vie et accueil de l'édition
- `src/modules/admin/{auth,comptes}.ts` — droits (`DROITS`) et comptes du back-office
- `src/middleware.ts`, `src/modules/jury/jeton-session.ts` — session glissante du jury (Edge, jose seulement)
- `src/lib/securite/image.ts` — validation d'image par les premiers octets, partagée photos de profil / logos
- `scripts/seed.ts` — jeu de données des trois éditions (`--demo`, `--reel`, `--securise`)

## État d'avancement
- [x] **Lot 0 — socle** : Next 15.5, Tailwind sur le preset du design, polices locales, PostgreSQL 16, Vitest, Playwright, budget perf, règle des adaptateurs
- [x] **Lot 1 — modèle de données** : 25 tables, migrations à la main, 8 adaptateurs, E.164, hachage des numéros, `Header`/`Footer`
- [x] **Lot 2 — parcours de vote** ⭐ : fiche candidate, liste filtrable, modale en trois étapes, parcours complet **sans JavaScript**, session votant 30 j, limitation de débit, audit, aperçu social
- [x] **Lot 3 — site public** : accueil à six phases piloté par la base, Le concept, L'édition, Contact, pages légales, palmarès, archives
- [x] **Lot 4 — espace jury** : lien d'invitation à usage unique, session glissante 2 h, grille de six critères, brouillon auto, validation définitive, récapitulatif imprimable
- [x] **Partenaires** (hors lot, fait en novembre) : liste unique, logos téléversés, ordre et rôle affiché, suppression
- [ ] **Lot 5 — back-office** : fait sauf **5.7, la séquence de clôture en 8 étapes** — sert en février, pas en janvier
- [ ] **Lot 7 — partage, référencement, mesure, performance** : Open Graph réel, `?src=` attribué au vote, `sitemap.xml`, données structurées, `noindex` sur `/jury` et `/admin`, 11 événements d'analytics, Web Vitals · **avant la finale**
- [ ] **Lot 8 — recette et sécurité** : 45 captures à 360 et 1440 px, revue AA, en-têtes et CSP, scénario k6, guide d'exploitation, astreinte de soirée · **avant la finale**
- [ ] **Lot 9 — mise en ligne** : comptes externes, bascule des adaptateurs, migrations en ligne, domaine, plafonds OTP, sauvegardes
- [ ] **Lot 6 — archives riches, actualités, kit presse, *Devenir partenaire*** · **après la finale**

## Décisions prises
- 2026-11-08 — **Unicité du vote portée par l'index partiel `votes_unicite`** (`where etat = 'valide'`), jamais en TypeScript — la base est le seul arbitre fiable sous concurrence ; on attrape la violation et on répond « déjà voté ». Les votes ne sont jamais supprimés, seulement invalidés avec motif.
- 2026-11-08 — **Aucun appel externe hors de `src/lib/adapters/`** (`pnpm verif-adapters`) — c'est ce qui permet de tout développer et tester sans ouvrir un seul compte.
- 2026-11-08 — **Rien de métier en dur** : zones, prix, pondérations, règles de vote, textes de phase en base — l'équipe change une limite en back-office et le règlement publié suit.
- 2026-11-08 — **Le vote fonctionne sans JavaScript** : le bouton Voter est un lien vers une page de saisie, que le script transforme en modale — réseau ivoirien et terminaux modestes.
- 2026-11-08 — **Next.js gelé en 15.5.x** jusqu'après la finale — la v16 renomme `middleware.ts` en `proxy.ts` et remplace `unstable_cache` par `use cache`, deux API dont dépend la stratégie de cache.
- 2026-11-08 — **Périmètre gelé en deux listes** : avant la finale lots 0-4, 5 réduit, 7 et 8 ; après la finale partenaires enrichis, contenus, archives, presse — le périmètre complet ne tenait pas dans le calendrier (écart −3 j).
- 2026-11-08 — **Recette simplifiée** : code de vote et second facteur désactivés pour développer sans friction, encart permanent au tableau de bord pour qu'on ne l'oublie pas.
- 2026-11-?? — **Phases réduites à cinq** (migration 0008) : `competition_en_cours` → `votes_ouverts` → `votes_clos` → `resultats` → `archivee`. `hors_saison` et `inscriptions_ouvertes` supprimées — le site n'a plus « deux visages », et `est_publiee` suffit comme interrupteur public.
- 2026-11-?? — **Les candidates sont ajoutées par les admins**, pas par inscription publique — `/candidater` renvoie vers WhatsApp.
- 2026-11-?? — **Partenaires en une seule liste**, sans rattachement par édition (migration 0005 supprime `partenaires_edition`) — la même liste s'affiche partout, archives comprises.
- 2026-11-?? — **Back-office en deux groupes d'onglets qui sont de vrais liens** : `/admin/competition/{...}` et `/admin/parametres?onglet=...` — chaque section a son adresse, donc elle se partage et se recharge. Les anciennes adresses (`/admin/votes`…) n'existent plus.
- 2026-11-?? — **`sessionAdmin()` relit le compte en base à chaque appel** — sans cela, couper un accès n'aurait d'effet qu'à l'expiration de la session, jusqu'à 8 h plus tard. Ne pas « optimiser » sans autre mécanisme d'invalidation.
- 2026-12-03 — **Un seul rôle, Administrateur.** `DROITS` et les trois rôles disparaissent : la séparation des pouvoirs supposait une équipe assez grande pour qu'elle ait un sens, et coûtait un écran de droits à comprendre. Couper l'accès remplace la rétrogradation, et c'est immédiat. Le dernier **compte actif** est protégé, comme l'était le dernier super-admin, et le second facteur est désormais attendu de tous les comptes.
- 2026-12-03 — **Les onglets sont posés par chaque page, pas par le gabarit.** Un gabarit serveur ne connaît pas l'adresse courante, et un composant client qui lirait `usePathname()` priverait d'`aria-current` les visiteurs sans JavaScript. Chaque page sait quel onglet elle est : c'est l'information la moins chère du monde.
- 2026-12-03 — **« Ouvrir les votes maintenant » déplace la date d'ouverture**, il ne pose pas un drapeau. C'est la même vérité que lit le déclencheur `votes_fenetre` en base : il n'y a pas deux endroits qui pourraient se contredire.
- 2026-12-03 — **Le classement n'est pas stocké tant que rien n'est proclamé** : il se recalcule à chaque affichage. L'équipe voit donc l'effet d'une note saisie ou d'une part modifiée aussitôt, sans bouton « recalculer » à chercher.
- 2026-12-01 — **Le cookie d'appareil est posé par le middleware, et transmis au rendu par un en-tête que le middleware écrase.** Un cookie ne peut pas être posé pendant le rendu d'une page, et au premier passage il n'existe que dans la réponse — `cookies()` ne le verrait pas. L'écrasement de l'en-tête est la partie sécurité : sans lui, n'importe qui enverrait `x-sp-appareil` et voterait sans limite. Vérifié.
- 2026-12-01 — **Une entrée de cache antérieure à une migration donne un résultat faux, pas une erreur.** Après `0009`, la fiche mise en cache n'avait pas `estPubliee` : `statutEdition` lisait `undefined`, concluait « brouillon », et le vote était refusé. En production un déploiement vide le cache ; en développement il faut arrêter le serveur et effacer `.next` après une migration.
- 2026-12-01 — **Unicité du vote sur l'appareil, pas sur l'IP** (migration 0009) — chez un opérateur mobile ivoirien, des milliers d'abonnés partagent une adresse : deux votantes du même réseau se voyaient refuser leur voix. L'appareil est un cookie signé posé et vérifié par le serveur ; l'IP devient un plafond (`editions.plafond_votes_par_ip_jour`). Sans vérification du numéro, ces défenses renchérissent la fraude, elles ne l'empêchent pas — arbitrage assumé par le client.
- 2026-12-01 — **Les deux parts, public et jury, sont configurables** avec une contrainte en base qui vérifie que la somme fait 1, comme le faisait `editions_somme_poids`. La migration **renormalise** 0,300 / 0,500 / 0,200 en 0,375 / 0,625 au lieu de poser 50/50 : écraser un réglage choisi par un défaut aurait perdu une décision.
- 2026-12-01 — **Le statut de l'édition se déduit des dates**, il n'est plus stocké. `editions.phase_courante` et le type `phase_edition` disparaissent. Les deux premières bascules se font donc seules, sans tâche planifiée ni intervention.
- 2026-12-01 — **Migrations rejouables** : 0007 insérait dans `pg_enum` (superutilisateur requis, silencieusement sans effet) et 0008 utilisait une valeur d'enum dans la transaction qui l'ajoutait. Les deux recréent désormais le type, et la conversion se fait en clause `USING`. Drizzle applique toute la chaîne dans **une seule transaction** : c'est la contrainte qui dicte cette forme.
- 2026-12-01 — **`detailSql()` extraite dans `src/lib/erreurs.ts`** — elle était privée dans `src/modules/vote/service.ts` et un écran du back-office l'importait d'un `@/lib/erreurs` qui n'existait pas. Un seul endroit sait lire une erreur PostgreSQL remontée par Drizzle (`e.cause`, `constraint_name`), et `lib` reste sous `modules` dans l'ordre des dépendances.
- 2026-11-?? — **Pas de champ de saisie dans une cellule de tableau en défilement** — à 360 px, un `w-[120px]` déjoue le confinement d'`overflow-x-auto` et fait déborder la page entière. L'édition se fait dans une fiche sous la liste.

## Bugs connus / points bloquants
- **Travail non commité** : 103 chemins modifiés ou non suivis, du 9 au 25 novembre — 6 migrations SQL, le découpage du back-office, l'écran Partenaires, `/dev-media`, la création d'édition, trois parcours Playwright. Dernier commit : 8 novembre. Un disque perdu = un mois perdu. **Risque le plus cher du projet aujourd'hui.**
- **Le code ne compile pas encore sur `refonte-back-office`** : 48 erreurs de typage restantes, toutes dans le périmètre des étapes E et F — publication des résultats et assistant de création (`modules/results/calcul.ts` 19, `modules/admin/nouvelle-edition.ts` 11), pages publiques secondaires (14). Le vote et le back-office, eux, sont propres.
- **Le captcha est reporté, pas écarté.** Tant qu'il n'est pas branché, un client sans cookie obtient un appareil neuf à chaque requête : un script peut voter en boucle, freiné seulement par le plafond de 40 votes par IP et par jour. L'adaptateur `src/lib/adapters/captcha.ts` existe et n'attend qu'un appel dans `voter()`. **À faire avant l'ouverture des votes du 20 janvier**, avec le second facteur du back-office (`pnpm db:seed --securise`).
- **`e2e/navigation.spec.ts` et `e2e/public.spec.ts` restent périmés** : ils attendent « L'édition 2026 » et « Candidater » au menu, là où l'en-tête affiche « Édition 2026 » et un lien WhatsApp. À reprendre à l'étape G, avec les pages publiques.
- **`pnpm e2e` dure 46 minutes et 29 tests n'ont pas été joués** sur la suite complète du 1er décembre, sans `maxFailures` ni `globalTimeout` au réglage. `navigation.spec.ts` seul prend 32 s : la lenteur vient d'ailleurs. À élucider avant de s'appuyer sur la suite pendant la refonte.
- **Réglages de recette à rallumer avant le 20 janvier** : `regles_de_vote.exige_otp` et `utilisateurs.deux_facteurs_actif` sont **désactivés**. `pnpm db:seed --securise` rétablit les deux. Sans eux, n'importe quel numéro permet de voter.
- **Contenus des finalistes en retard** : photos, vidéos et présentations attendues de Gouli & Co le **27 novembre**. À relancer.
- **Compte WhatsApp Business non confirmé** : s'il n'aboutit pas avant le 13 janvier, le SMS devient le canal primaire, à budgéter autrement.
- **Dates à confirmer** par Gouli & Co : ouverture du 20 janvier, clôture du 3 février, date de la cérémonie.
- **Pièges connus, non des bugs** : les fonctions `unstable_cache` renvoient des chaînes ISO, jamais des `Date` ; une erreur PostgreSQL a son vrai message dans `e.cause` (`detailSql()`) ; le preset du design met `md` à 1024 px et `sm` à 768 px ; toute écriture du back-office qui change l'affichage public doit appeler `invaliderEdition()`.

## Prochaine étape
**Étape E : les prix et la proclamation.** C'est ce qui manque pour que l'onglet Résultats soit complet.
1. Réécrire `src/modules/results/calcul.ts` sur le nouveau calcul (19 erreurs de typage y attendent) : plus de notes par juré ni de chiffre d'affaires, deux parts, `note_jury_sur20`.
2. Les prix par édition : nom, montant en FCFA, et **trois modes d'attribution seulement** — 1re de la catégorie, plus de votes du public, choix manuel. L'enum est déjà réduit à trois valeurs par la migration `0009`.
3. « Publier les résultats », avec confirmation par le mot `PUBLIER` : fige le classement dans `resultats`, pose `resultats_publies_le`, et bascule le statut déduit sur « Résultats publiés ». Définitif.
4. Un nouvel écran de création de compétition (`/admin/competition/nouvelle`) : l'assistant en trois étapes. `src/modules/admin/nouvelle-edition.ts` est à reprendre (11 erreurs).

Le captcha reste à brancher dans `voter()` : reporté, pas écarté.

## Journal des sessions
- 2026-11-08 — Lots 0 à 4 livrés et commités : socle, modèle de données, parcours de vote (10 scénarios), site public, espace jury. Lot 5 (back-office) livré en grande partie. Recette simplifiée activée. Accueil : bandeau photo des pages secondaires, logos des partenaires, portrait détouré et halo rose. **Dernier commit du dépôt.**
- 2026-11-09 → 11-25 — *(non commité)* Migrations 0003→0008 : photo de profil, logo partenaire, liste unique des partenaires, vote par IP, phase `archivee`, retrait de `hors_saison`. Back-office redécoupé en `competition/` + `parametres/`. Écran Partenaires. Route `/dev-media`. Création d'une édition (`nouvelle-edition.ts`, `modele.ts`). Validation d'image partagée. Trois parcours Playwright : `edition`, `parametres`, `partenaires`.
- 2026-12-01 — Création de ce fichier. Il n'existait pas : l'état du projet n'était lisible que dans `CLAUDE.md`, `docs/PLAN_DEV.md` et l'historique git. Mis au format du gabarit de suivi.
- 2026-12-01 — Première vérification depuis le 8 novembre. Trois correctifs pour la faire passer : `detailSql()` extraite dans `src/lib/erreurs.ts` (import mort dans `admin/actions/candidate/creer`), cinq apostrophes typographiques dans `admin/(tableau)/page.tsx`, code mort retiré de `vote/service.ts` (`MESSAGE_REFUS`, import `reglesDeVote`). **`pnpm verif` passe : 128 tests, 12 fichiers.** Migrations appliquées, jeu de données `--demo` posé (fenêtre de vote du 28 novembre au 12 décembre), serveur de développement vérifié sur 14 routes.
- 2026-12-01 *(suite)* — **Étape A faite.** Les 103 chemins sont commités en six commits par sous-système (migrations, vote par IP, back-office, site public, parcours et configuration, documentation). Arbre propre. `pnpm e2e` joué pour la première fois depuis le 8 novembre : **69 passés, 8 échoués, 29 non joués, 46 min**. Les 8 échecs sont des tests périmés, pas des régressions — vérifié un par un en rejouant chaque cas isolément.
- 2026-12-01 *(suite)* — **Refonte du back-office validée** par le client. Cinq décisions : unicité du vote sur l'appareil (cookie signé + empreinte) avec l'IP en plafond ; pas de captcha pour l'instant ; parts public et jury toutes deux configurables dans les paramètres de la compétition ; plus d'espace jury sur la plateforme ; chiffre d'affaires retiré, tout est saisi par les admins. **Prochaine : étape B, migration 0009.**
- 2026-12-01 *(suite)* — **Étape B faite, sur la branche `refonte-back-office`.** Migration `0009` : neuf tables supprimées, l'unicité du vote passée à l'appareil, le déclencheur de fenêtre réécrit, les notes du jury reprises en note /20 (20 valeurs recoupées au centième avec l'ancien calcul), zones et étapes repliées en texte libre, chiffres d'affaires versés au journal d'audit. Essayée sur une copie complète avant application. Résultats 2025 vérifiés identiques par empreinte. Au passage, **réparé sur `main`** une chaîne de migrations non rejouable : 0006 à 0008 n'étaient enregistrées nulle part et `pnpm db:reset` reconstruisait une base sans elles — le déploiement en ligne les aurait manquées.
- 2026-12-01 *(suite)* — **Étape C faite.** Vote en un clic par appareil : cookie signé `sp_appareil` posé par le middleware, unicité portée par l'index `votes_unicite`, IP reléguée au plafond journalier. Statut de l'édition déduit des dates dans `modules/edition/statut.ts`, lu de la même façon par le service de vote, les écrans et le déclencheur en base. Tout le parcours de vérification par téléphone est supprimé — routes, adaptateur OTP, hachage des numéros, `PHONE_HASH_SECRET`. Migration `0010` rétablit la contrainte de fenêtre ordonnée, perdue avec `regles_de_vote`. Jeu de données et fixtures de test adaptés. **136 tests de domaine et 10 parcours Playwright verts**, dont deux appareils derrière la même IP qui votent tous les deux. Plafond IP vérifié à la main : 40 acceptés, puis 429. En-tête d'appareil forgé : ignoré.
- 2026-12-03 — **Étape D faite.** Accueil « Compétitions » (une carte par édition, un bouton par statut), page à trois onglets qui sont de vraies adresses, onglet Finalistes complet (ajouter, modifier, retirer ; lien vidéo limité à YouTube/Facebook/TikTok ; slug immuable), onglet Votes (classement par catégorie, courbe par jour avec pics, ouvrir/fermer, examen et invalidation des voix d'une finaliste), onglet Résultats (deux parts, note /20, classement recalculé à l'affichage). Rôle unique, menu à trois entrées. Calcul du classement réécrit sur deux composantes. Espace jury et anciens écrans supprimés. **117 tests de domaine et 39 parcours Playwright verts**, 360 px compris.
