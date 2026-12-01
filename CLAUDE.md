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
pnpm db:seed        # site sans compétition : archives 2025 seules
pnpm db:seed --demo # + édition 2026 en pleine finale (exigé par pnpm e2e)
pnpm db:test        # crée et migre la base splendide_test
pnpm verif-audit    # vérifie la chaîne de hachage du journal d'audit
```

## État d'avancement

- **Lot 0 — socle : fait.** Next 15.5 + TypeScript strict, Tailwind 3 branché sur le preset du design, polices Anton et Inter servies localement, PostgreSQL 16 local, Vitest, Playwright, budget de performance, règle des adaptateurs. Page vivante du design system : `/socle`.
- **Lot 1 — modèle de données et socle métier : fait.** 25 tables Drizzle, migrations SQL écrites à la main (index unique partiel des votes, fonction d'audit chaînée, déclencheurs de fenêtre de vote et de notes définitives, révocations de droits), 8 adaptateurs, normalisation E.164, hachage des numéros, jeu de données des trois éditions, `Header` et `Footer`. 64 tests Vitest dont 23 d'intégration, 14 parcours Playwright.
- **Lot 2 — parcours de vote : fait.** Fiche candidate pré-rendue, liste des finalistes filtrable, modale de vote en trois étapes, parcours complet **sans JavaScript**, trois routes JSON, session votant de 30 jours, limitation de débit, journal d'audit à chaque vote, aperçu social généré. 14 parcours Playwright, dont les dix scénarios obligatoires.
- **Lot 3 — site public : fait.** Accueil à six phases piloté par la base, Le concept, L'édition, Contact, quatre pages légales, palmarès et archives sur les données réelles. Plus aucun lien de navigation en 404. 52 parcours Playwright.
- **Lot 4 — espace jury : fait.** Connexion par lien d'invitation à usage unique, session glissante de 2 h tenue par le middleware, liste filtrée par catégories affectées, grille de six critères avec brouillon automatique, validation définitive en deux temps, récapitulatif imprimable, script de relance. Cloisonnement vérifié par un test qui forge l'URL d'une finaliste non affectée.
- **Lot 5 — back-office : en grande partie fait.** Connexion mot de passe + second facteur, tableau de bord avec interrupteur des votes, votes et anomalies avec invalidation motivée et export CSV, calcul et publication des résultats, création d'une édition et mise en ligne, paramètres d'édition, jury, candidates, paramètres du back-office (utilisateurs, mon profil, sécurité). **Reste la séquence de clôture (8 étapes)** : elle sert en février, pas en janvier.
- **Partenaires : fait.** **Une seule liste**, la même sur tout le site : créer, modifier, logo, ordre, rôle affiché, supprimer. Pas de rattachement par édition. Logos par le port de stockage, servis par `/dev-media`. Reste du **lot 6** (archives riches, actualités, kit presse) : après la finale.

### Les deux états du site

- Le site n'a plus « deux visages ». Le cycle de vie d'une édition est : `competition_en_cours` → `votes_ouverts` → `votes_clos` → `resultats` → `archivee`. L'archivage est une clôture définitive : l'édition reste consultable dans le palmarès. Les phases `hors_saison` et `inscriptions_ouvertes` n'existent plus (migration 0008).
- Quand une édition active (non archivée) est publiée, « Édition {year} » apparaît dans le menu du site public. Sans édition active, le menu n'a pas d'entrée d'édition.
- **Les candidates sont ajoutées par les admins**, pas par inscription publique sur le site. La page `/candidater` invite à contacter l'équipe sur WhatsApp.
- **L'édition vitrine** — celle dont l'accueil montre les chiffres et les lauréates — est la plus récente dont les résultats sont publiés, **y compris l'édition courante elle-même**. Sans cette distinction, un site qui n'a qu'une édition en ligne n'afficherait aucun palmarès (`src/modules/edition/accueil.ts`).
- **Une édition neuve se crée en back-office** : Éditions → Nouvelle édition. Elle naît **brouillon** (`est_publiee = false`, phase `competition_en_cours`) et reprend d'un clic ce qui ne change pas d'une année à l'autre. `est_publiee` est l'interrupteur public, séparé de la phase. Le modèle d'une édition neuve — catégories, sept étapes, grille du jury, textes de bandeau, indicatifs — vit dans `src/modules/edition/modele.ts`, et le jeu de données s'en sert aussi : une seule source.
- Les textes repris de l'édition précédente passent par `remplacerAnnee()`. C'est volontairement grossier, et documenté comme tel.
- Jamais repris d'une année sur l'autre : les dates des étapes, les candidates, les jurés, les votes.
- **Un message d'erreur passé en `?e=` ne se redécode pas** : Next décode déjà les paramètres d'URL, et `decodeURIComponent` plante la page dès que le message contient un « % » — par exemple « la somme fait 110 % ».

### La forme du back-office

- Deux groupes d'écrans, chacun avec ses onglets : **Compétition**
  (`/admin/competition/{editions,candidates,votes,jury,resultats}`) et **Paramètres**
  (`/admin/parametres?onglet={utilisateurs,profil,securite}`). Le menu latéral ne porte qu'une entrée par groupe.
- Les onglets sont de **vrais liens**, pas des boutons JavaScript : chaque section a son adresse, donc elle se partage, se recharge et s'ouvre dans un nouvel onglet. Compétition les met dans le chemin, Paramètres dans un paramètre d'URL — les cinq écrans de la compétition existaient déjà comme routes, les trois panneaux des paramètres non.
- Chaque écran garde son propre `h1` sous les onglets : le nom du groupe est dans le menu et au-dessus des onglets, jamais dupliqué en titre.
- Les anciennes adresses (`/admin/editions`, `/admin/votes`…) **n'existent plus**. Rien d'externe n'y pointait ; si un signet traîne, l'entrée est `/admin`.

### Les comptes du back-office

- `sessionAdmin()` **relit le compte en base** à chaque appel : le cookie est signé mais figé, et le middleware le reconduit à chaque page. Sans cette relecture, couper un accès ou changer un rôle n'aurait d'effet qu'à l'expiration de la session, jusqu'à huit heures plus tard. Ne « optimisez » pas cette requête sans remettre un autre mécanisme d'invalidation.
- **Supprimer un compte efface la personne, pas ses écritures.** Aucune clé étrangère ne pointe vers `utilisateurs` : les consentements saisis, les votes invalidés, les anomalies traitées et les résultats publiés gardent l'identifiant d'un compte disparu. D'où trois précautions : l'écran compte ces écritures et les annonce avant de confirmer, le journal d'audit enregistre nom, adresse et rôle **avant** la suppression, et la coupure d'accès (`utilisateurs.desactive_le`) est présentée comme l'option qui ne perd rien.
- Personne ne change son propre rôle, ne coupe son propre accès ni ne supprime son propre compte, et le **dernier super-admin actif** est protégé — y compris contre une session restée ouverte après une rétrogradation.
- Le second facteur est **personnel** : un super-admin ne peut pas le poser sur le compte d'un autre. La clé est fabriquée inactive, activée par un vrai code, et retirée seulement contre le mot de passe.
- Un mot de passe réinitialisé part par l'adaptateur courriel (en développement : `.dev/mail/`) et ne s'affiche jamais à l'écran de celui qui déclenche la réinitialisation.
- Les droits sont dans `DROITS` (`src/modules/admin/auth.ts`), par écran et non par rôle codé en dur dans les pages.
- **Mon profil** porte l'identité et la photo ; **Sécurité** porte le mot de passe et le second facteur. Ce ne sont pas des traits d'identité mais des protections d'accès, et on les règle là où l'on regarde l'état de la sécurité.
- La photo de profil passe par le **port de stockage** (`.dev/storage` en local, un bucket en production), jamais par `node:fs` en direct. Le format est reconnu à ses **premiers octets**, pas à l'extension du fichier : un script renommé `.png` serait servi comme une image. Le nom déposé porte un horodatage, donc une URL ne change jamais de contenu et se met en cache sans limite ; l'ancienne photo est effacée au remplacement.
- `utilisateurs.photo_url` et `photo_reference` sont deux choses : l'URL est ce que l'écran affiche, la référence ce que le port sait relire et supprimer. Elles ne coïncident que pour l'adaptateur local.
- La validation d'image est partagée : `src/lib/securite/image.ts` reconnaît JPEG/PNG/WebP aux premiers octets et refuse le SVG (un vectoriel peut porter du script). Photos de profil **et** logos de partenaires passent par là.
- Les partenaires sont **une seule liste** (`partenaires`), affichée partout : il n'y a **pas** de rattachement par édition. L'ordre d'affichage et le rôle (« Parrain ») vivent sur le partenaire lui-même, et toute modification se voit aussitôt (`invaliderPartenaires()`). **Supprimer** (mot `SUPPRIMER`) le retire du site entier, archives comprises. Le pied de page n'affiche que les institutionnels. Un logo déposé dans `public/` (sans `logo_reference`) se retire de la fiche mais pas du disque : il faut un développeur. L'ancienne table `partenaires_edition` a été supprimée par la migration `0005` (données reprises sur le partenaire).
- `/dev-media/<chemin>` est la route qui sert les fichiers du stockage **local** — l'adaptateur promettait cette URL sans que rien ne la serve. Elle répond 404 hors stockage local, n'accepte qu'une liste blanche d'extensions, et ne lit jamais `.dev/private`, où vivent les pièces d'identité.
- Dans Paramètres **et dans Partenaires**, **modifier et supprimer sont des adresses** (`?modifier=<id>`, `?supprimer=<id>`), pas des fenêtres JavaScript : la liste reste une liste, l'écran marche sans script, et un refus réaffiche le panneau sur le compte concerné.

### Ce qu'il faut savoir avant de toucher au vote

- L'unicité est portée par l'index `votes_unicite` (partiel, `where etat = 'valide'`). Ne la réimplémentez pas en TypeScript : attrapez la violation et renvoyez « déjà voté ».
- Un vote hors fenêtre ou hors phase est refusé par le déclencheur `votes_fenetre`. Le jeu de données et les tests le contournent explicitement par `set local splendide.ignorer_fenetre = 'on'`.
- Le journal d'audit ne s'écrit que par `select audit_append(...)` : le rôle applicatif n'a ni INSERT, ni UPDATE, ni DELETE dessus.
- `pnpm db:seed --demo` ouvre la fenêtre de vote **maintenant**, pour que le parcours soit développable. `--reel` pose le 20 janvier 2027.
- En développement, le code de vote s'affiche dans le terminal et s'écrit dans `.dev/otp.log`. Les tests le lisent là.
- Les fonctions mises en cache (`unstable_cache`) renvoient des **chaînes ISO**, jamais des `Date` : le cache sérialise en JSON. Réhydratez avec `contexteEdition()` / `contexteParticipation()`.
- Une erreur PostgreSQL remontée par Drizzle a son vrai message dans `e.cause` : utilisez `detailSql()` plutôt que `e.message`.
- Les textes du bandeau d'accueil vivent dans `contenus` (type `texte_phase`, un par phase), pas dans le code. Le code ne porte qu'un repli neutre.
- Le règlement des votes est **composé à partir de `regles_de_vote`** : changer une limite en back-office change le texte publié. Ne jamais y écrire une règle en dur.
- Un cookie ne peut pas être posé pendant le rendu d'une page : la session glissante du jury est renouvelée dans `src/middleware.ts`. Le middleware tourne sur Edge, donc il n'importe que `modules/jury/jeton-session.ts` (jose seulement, jamais `node:crypto`).
- Toute écriture du back-office qui change l'affichage public appelle `invaliderEdition()` : sans cela, l'équipe changerait la phase et ne verrait rien bouger pendant une minute.
- Une note verrouillée ne se déverrouille pas, même par un administrateur : le déclencheur `notes_definitives` l'interdit. C'est voulu.
- Le bandeau de l'accueil porte le portrait détouré de `public/accueil/` et un halo rose en dégradés CSS. Le dégradé reste sombre à gauche, là où se trouve le texte : le contraste du titre ne dépend jamais de l'image. `scripts/preparer-photo.mjs` rogne un détourage sur son sujet et le réencode en WebP avec transparence.
- Un tableau large dans un conteneur `overflow-x-auto` défile seul — **sauf** s'il contient un formulaire avec des champs à largeur fixe (`w-[120px]`…) dans une cellule : à 360 px, les contrôles de formulaire déjouent le confinement du conteneur et c'est la page entière qui déborde. Règle retenue : pas de champ de saisie dans une cellule de tableau en défilement. Les colonnes restent en affichage seul, l'édition se fait dans une fiche sous la liste.
- Attention aux points de rupture : le preset du design définit `md` à **1024 px** (et `sm` à 768), pas les valeurs par défaut de Tailwind.
- Les pages secondaires ouvrent toutes sur `PageHero` : photo pleine largeur, voile, fil d'Ariane, pilule rose, titre Anton dont la dernière ligne passe en rose. Référence : artboard « PageHero » du canevas de design. Les finalistes et les pages légales gardent leur en-tête clair, comme la maquette.
- Tant qu'une photo manque, le bandeau affiche un fond hachuré et, **en développement seulement**, le descriptif de la photo attendue. Fournir la photo = renseigner `photoUrl`.
- Les logos des partenaires sont dans `public/partenaires/`, découpés de la planche fournie par Gouli & Co (`scripts/decouper-logos.mjs` refait l'opération). Ils ont un fond blanc : sur le fond nuit du pied de page, ils ont besoin de leur propre tuile blanche.
- **Recette simplifiée, en cours.** Le code de vote (`regles_de_vote.exige_otp`) et le second facteur du back-office (`utilisateurs.deux_facteurs_actif`) sont **désactivés**. Le tableau de bord l'affiche en permanence. `pnpm db:seed --securise` rallume les deux ; ils doivent l'être avant l'ouverture des votes. Les parcours de test posent eux-mêmes le réglage dont ils ont besoin et le remettent ensuite.
- Les actions irréversibles exigent la saisie d'un mot : `CLOTURER` pour fermer les votes ou clore la notation, `PUBLIER` pour proclamer, `RETIRER` pour retirer une édition du site, `SUPPRIMER` pour effacer un compte.
- `pnpm budget` construit dans `.next-budget/` : sinon il écrase le `.next` du serveur de développement, qui tombe en plein travail.
- `pnpm e2e` **exige le jeu de données `--demo`** : les parcours de vote, de jury et de phases supposent une finale en cours. `pnpm db:seed` seul remet le site sans compétition et fait échouer la suite.
- `pnpm e2e` lance son propre serveur sur le port 3010 avec `CACHE_TTL=1` : il ne touche pas au `pnpm dev` de la personne. La suite est sérialisée (`workers: 1`) parce que plusieurs fichiers écrivent dans la même base.

Next.js reste en **15.5.x** pendant toute la préparation de la finale : la version 16 renomme `middleware.ts` en `proxy.ts` et remplace `unstable_cache` par `use cache`, deux API sur lesquelles repose la stratégie de cache. Migration prévue après la finale, avec le codemod officiel.
