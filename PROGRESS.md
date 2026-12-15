# PROGRESS — Splendide Compétition
Dernière mise à jour : 2026-12-15

## Objectif du projet
Site multi-éditions de **Splendide Compétition**, la compétition commerciale féminine portée par Gouli & Co (Côte d'Ivoire). Le cœur est la **finale digitale** : une fiche par finaliste avec sa vidéo de vente, et un vote public gratuit, **en un clic, sans inscription**. Autour, un back-office en français, refondu en décembre 2026 sur la règle « un écran, une tâche, un bouton ».
**Échéance qui commande tout : ouverture des votes le mercredi 20 janvier 2027**, mise en ligne votes fermés le 13 janvier. *(Calendrier en cours de replanification avec Gouli & Co.)*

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
- `src/db/schema.ts` — 16 tables Drizzle
- `drizzle/0000` → `drizzle/0012` — migrations SQL (index unique partiel des votes, audit chaîné, déclencheurs)
- `src/modules/vote/{service,regles,appareil}.ts` — domaine du vote et identité d'appareil
- `src/modules/edition/statut.ts` — **le statut se déduit des dates**, il n'est pas stocké
- `src/modules/admin/{competitions,prix,finalistes,comptes}.ts` — le back-office
- `src/modules/results/{score,calcul}.ts` — classement à deux composantes et proclamation
- `src/middleware.ts` — cookie d'appareil et sessions du back-office (Edge, jose seulement)
- `src/lib/securite/image.ts` — validation d'image par les premiers octets, partagée profils / logos / finalistes
- `scripts/seed.ts` — jeu de données des trois éditions (`--demo`, `--reel`, `--securise`)

## État d'avancement
- [x] **Lot 0 — socle** : Next 15.5, Tailwind sur le preset du design, polices locales, PostgreSQL 16, Vitest, Playwright, budget perf, règle des adaptateurs
- [x] **Lot 1 — modèle de données** : 25 tables, migrations à la main, 8 adaptateurs, E.164, hachage des numéros, `Header`/`Footer`
- [x] **Lot 2 — parcours de vote** ⭐ : fiche candidate, liste filtrable, **vote en un clic**, parcours complet **sans JavaScript**, unicité par appareil, plafond par IP, captcha branché, audit, aperçu social
- [x] **Lot 3 — site public** : accueil à six phases piloté par la base, Le concept, L'édition, Contact, pages légales, palmarès, archives
- [x] ~~**Lot 4 — espace jury**~~ : **supprimé** par la refonte. Les jurés transmettent leurs notes à l'équipe, qui saisit une note sur 20 par finaliste.
- [x] **Partenaires** (hors lot, fait en novembre) : liste unique, logos téléversés, ordre et rôle affiché, suppression
- [x] **Refonte du back-office** (étapes A à G, 1er–3 décembre) : vote en un clic par appareil, accueil « Compétitions », trois onglets, prix et proclamation, assistant de création, pages publiques. **Suite de recette entièrement verte.**
- [ ] **Lot 7 — partage, référencement, mesure, performance** : Open Graph réel, `?src=` attribué au vote, `sitemap.xml`, données structurées, `noindex` sur `/jury` et `/admin`, 11 événements d'analytics, Web Vitals · **avant la finale**
- [ ] **Lot 8 — recette et sécurité** : 45 captures à 360 et 1440 px, revue AA, en-têtes et CSP, scénario k6, guide d'exploitation, astreinte de soirée · **avant la finale**
- [ ] **Lot 9 — mise en ligne** : comptes externes, bascule des adaptateurs, migrations en ligne, domaine, clés Turnstile, sauvegardes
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
- 2026-12-03 — **Les pourcentages affichés arrondissent une part et déduisent l'autre** (`partsEnPourcents()`). Arrondir les deux séparément donne 63 % + 38 % = 101 %, sur une page qui parle de transparence et dans la largeur des segments de la barre.
- 2026-12-03 — **Le règlement des votes reste composé à partir des réglages réels** — fenêtre, parts, plafond par IP — et non d'un texte figé. C'est la seule façon de garantir que la règle publiée et la règle appliquée ne divergent jamais.
- 2026-12-03 — **Les budgets de temps de la recette sont larges par nature** : 60 s par test, 15 s par assertion. Le serveur de recette est un `next dev` qui **compile** chaque écran au premier passage ; ce n'est pas de la lenteur applicative. Un budget serré faisait échouer des tests en affirmant que rien ne s'était passé alors que tout s'était passé une seconde trop tard.
- 2026-12-03 — **Trois modes d'attribution des prix, et trois seulement** : 1re de la catégorie, plus de votes du public, choix manuel. Les deux premiers se calculent, le troisième est stocké (`prix.laureate_choisie_id`, migration 0011) parce qu'il ne se déduit de rien. Une contrainte refuse un choix manuel sur un mode calculé.
- 2026-12-03 — **La compétition est enregistrée dès l'étape 1 de l'assistant.** C'est ce qui rend « quitter et reprendre » vrai sans effort : il n'y a pas d'état en session à retrouver, juste un brouillon en base. Les étapes 2 et 3 travaillent sur une édition qui existe déjà, et l'étape 2 réutilise l'onglet Finalistes au lieu d'en dupliquer le formulaire.
- 2026-12-03 — **Un refus de validation renvoie la saisie.** Un formulaire qui se vide sur une erreur est la façon la plus sûre de faire détester un back-office.
- 2026-12-03 — **La recette attend une condition, jamais un délai.** `rechauffer()` faisait deux pauses fixes et espérait que le cache se soit régénéré : ça tenait pour un fichier seul et échouait dès que deux se suivaient, sur un test différent à chaque fois. `attendreVote()` et `attendreTexte()` interrogent la page jusqu'à ce qu'elle serve l'état attendu. **Le service de vote lit le cache, pas la base** : changer une date en base ne suffit pas, il faut attendre que la fiche le serve.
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

### Ce qui bloque vraiment
- **La branche `refonte-back-office` n'est pas fusionnée dans `main`.** Onze commits, `pnpm verif` et `pnpm e2e` verts, chaîne `0000 → 0012` rejouable depuis une base vide. C'est une décision à prendre, pas une tâche.
- **Le second facteur du back-office est désactivé** pour la recette. `pnpm db:seed --securise` le rallume. **Avant l'ouverture des votes.**
- **Turnstile n'a pas de clés.** Le captcha est branché et testé en mode `pass` ; il faut `TURNSTILE_SITE_KEY` et `TURNSTILE_SECRET`, et poser `CAPTCHA=turnstile`. Sans elles, le vote reste tenu par l'appareil reconnu et le plafond par IP — ce n'est pas une porte ouverte, mais c'est une protection en moins contre les fermes de clics.
- **Le widget Turnstile n'est pas posé dans la page.** L'adaptateur valide un jeton côté serveur ; il n'y a encore rien qui en produise un. À faire avec les clés.

### En attente de Gouli & Co
- **Deux Diplômées sur dix-sept.** Un prix d'un million de francs se joue par catégorie : la Meilleure Splendide Diplômée se disputerait à deux. Techniquement sans objet ; médiatiquement, c'est un sujet pour Gouli & Co.
- **Le découpage nom / prénoms est une supposition pour trois finalistes** — n° 06 Gonne Gouely, n° 12 Koné Ange Djessou Scherifat, n° 17 Timité Nakognon Mariam. Les cartes écrivent le nom de famille en premier, sans séparer les noms composés. Corrigeable en deux clics au back-office.
- **La commune est enregistrée (`candidates.ville`) mais affichée nulle part.** Les cartes la montrent déjà ; la rendre publique dans le texte du site reste à décider.
- **Un seul consentement est enregistré comme accordé** : nom-et-photo, que la fourniture des cartes atteste. Vidéo, niveau d'études, chiffre d'affaires et communication future attendent un **document signé** — le site masque ce qui n'est pas accordé.
- **Vidéos de vente et présentations** des finalistes : aucune n'est renseignée.
- **Compte WhatsApp Business** : il ne sert plus au vote, mais il reste le canal de contact du pied de page et de `/candidater`.
- **Dates à confirmer** : ouverture du 20 janvier, clôture du 3 février, date de la cérémonie.

### Pièges connus, non des bugs
- Les fonctions `unstable_cache` renvoient des **chaînes ISO**, jamais des `Date`.
- **Le service de vote lit le cache, pas la base** : changer une date en base ne suffit pas, il faut attendre que la fiche la serve.
- **Une entrée de cache antérieure à une migration donne un résultat faux, pas une erreur.** En local, arrêter le serveur et effacer `.next` après une migration.
- Une erreur PostgreSQL a son vrai message dans `e.cause` (`detailSql()`).
- Le preset du design met `md` à **1024 px** et `sm` à 768 px.
- Toute écriture du back-office qui change l'affichage public doit appeler `invaliderEdition()`.
- Les parts d'une édition perdent leur précision au premier passage par l'écran (0,375 → 0,380) : l'écran travaille en pourcentages entiers, et la somme reste exactement 1. À savoir, pas à corriger.

## Prochaine étape
**La refonte et le durcissement du vote sont terminés.** Deux choses à trancher, puis le périmètre d'avant-finale reprend.

1. **Fusionner `refonte-back-office` dans `main`** — onze commits, tout vert. Une décision.
2. **Les clés Turnstile**, et le widget à poser dans la page de vote. Sans elles, le captcha est branché mais inerte.

Puis, dans l'ordre d'utilité :

- **Lot 7** — partage et référencement : Open Graph vérifié sur appareils réels, `?src=` attribué au vote, `sitemap.xml`, données structurées, `noindex` sur `/admin`, analytics derrière l'adaptateur, Web Vitals.
- **Lot 8** — recette et sécurité : captures à 360 et 1440 px, revue d'accessibilité AA, en-têtes et CSP, test de charge, guide d'exploitation, astreinte de soirée.

**`docs/DESIGN_BRIEF.md` et `docs/PLAN_DEV.md` décrivent l'avant-refonte** — espace jury, vote par code, phases, trois rôles. À reprendre, ou à marquer comme historiques.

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
- 2026-12-03 *(suite)* — **Étape E faite.** Prix à trois modes d'attribution (migration `0011` pour le choix manuel), proclamation définitive protégée par trois conditions bloquantes et le mot `PUBLIER`, mise en ligne et retrait du site, assistant de création en trois étapes. **Migration `0012` : un vrai bug trouvé par la recette** — `resultats.score_*` était en `numeric(6,5)`, soit un maximum de 9,99999, et toute proclamation échouait sur un dépassement de capacité puisque les scores vont désormais jusqu'à 20. Recette stabilisée : les attentes fixes remplacées par des attentes de condition, quatre fichiers de parcours passant de 4 min 42 avec un échec à 1 min 24 sans aucun. `e2e/edition.spec.ts` supprimé (ancien écran de création). **117 tests de domaine, 47 parcours sur 48.**
- 2026-12-03 *(suite)* — **Étape G faite : la refonte est terminée.** `/reglement-des-votes` réécrit (il publiait une règle fausse), `/confidentialite` corrigé (il annonçait la conservation de numéros qui ne sont plus collectés), page d'édition et liste des finalistes alignées, archives et palmarès sur le statut déduit, FAQ de support et microcopie du vote nettoyées. **Un lien mort « Espace jury » traînait dans le pied de page de tout le site**, et le test l'affirmait visible. Les pourcentages affichés ne faisaient pas 100 (63 + 38). Deux défauts d'isolation de la recette corrigés. **99 parcours Playwright verts en 4 min 24, 117 tests de domaine, chaîne `0000 → 0012` rejouable depuis une base vide.** `CLAUDE.md` réécrit : il décrivait un produit qui n'existe plus.
- 2026-12-03 *(suite)* — **Vote durci, captcha branché.** Le captcha seul aurait été du théâtre : il exige JavaScript, et le vote doit fonctionner sans — un script serait passé par le chemin sans script. Mesuré avant correctif : cinq POST sans cookie, cinq voix. Le middleware dit désormais au rendu si l'appareil a été **présenté** ou **fabriqué à l'instant** (`x-sp-appareil-connu`), et le vote exige un appareil reconnu. Un script doit donc garder son cookie, et retombe sous « une voix par appareil et par jour ». Mesuré après : **zéro voix**. `TurnstileCaptcha` valide le jeton côté serveur, par-dessus. **100 parcours Playwright.**
- 2026-12-15 — Reprise après douze jours. `pnpm verif` passe (117 tests), arbre propre, 13 migrations, 16 tables. **`PROGRESS.md` corrigé** : son en-tête promettait encore un vote vérifié par code et un espace jury, son architecture listait `DROITS`, `modules/jury` et 25 tables, et la moitié de ses points bloquants étaient résolus depuis le 3 décembre.
- 2026-12-15 *(suite)* — **Les 17 finalistes sont importées.** `scripts/importer-finalistes.ts` remplace les finalistes d'une édition par la liste réelle : nom, catégorie, commune, numéro, photo et consentements, en une transaction, sur base locale seulement et jamais sur une édition proclamée. Les cartes de Gouli & Co sont servies **telles quelles** depuis `public/finalistes/` — décision du client, pas de rognage : dans le conteneur 4/5, `object-cover` ne retire que 35 px de chaque côté, donc la pastille et le texte incrustés restent entiers. Les vingt « Candidate NN » du jeu de données et leurs 2 409 voix fictives sont remplacés. **`pnpm db:seed --demo` et `pnpm importer-finalistes` se défont l'un l'autre** : après un `pnpm e2e`, relancer l'import. Les parcours ne nomment donc plus aucun slug en dur — `premiereFinaliste()` le lit en base. **100 parcours verts, 117 tests de domaine.**
