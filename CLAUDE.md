# Splendide Compétition — instructions de dépôt

Site de **Splendide Compétition**, la compétition commerciale féminine portée par **ENTREPRISE GOULI-CO** (Côte d'Ivoire). Le cœur du site est la **finale digitale** : une fiche par finaliste, sa vidéo de vente, et un vote public gratuit, en un clic, sans inscription.

## À lire avant de coder

| Besoin | Fichier |
| --- | --- |
| **Où en est le projet, et quoi faire ensuite** | `PROGRESS.md` — à lire en entier, en premier |
| Règles métier, parcours, microcopie, conformité | `docs/DESIGN_BRIEF.md` — source de vérité fonctionnelle |
| Architecture technique, adaptateurs, chemin du vote | `docs/ARCHITECTURE.md` |
| Lots, calendrier, jalons, périmètre | `docs/PLAN_DEV.md` |
| Tables, champs, contraintes PostgreSQL | `docs/data-model.md` |
| **Tout ce qui concerne l'interface** | `design/CLAUDE.md`, puis `design/docs/SCREENS.md` et `design/docs/COMPONENTS.md` |

`design/` est le dossier du designer, en **lecture seule** : captures, HTML rendu, sources de maquette, tokens, polices, logos. On n'y écrit pas.

**Attention** : `docs/DESIGN_BRIEF.md` et `docs/PLAN_DEV.md` décrivent le produit d'avant la refonte du back-office (décembre 2026) — espace jury, vote vérifié par code, phases paramétrables, trois rôles. Ces trois choses n'existent plus. En cas de contradiction, `PROGRESS.md` et ce fichier font foi.

## Règles du dépôt

- **Français partout** : code, commentaires, messages de commit, noms de tables et d'énumérations. Tutoiement pour le grand public et les candidates, vouvoiement pour les partenaires et le back-office.
- **Rien de métier en dur.** Catégories, prix, parts du classement, fenêtre de vote, textes de bandeau : en base. Un `[date]` ou `[Montant]` de maquette est une donnée, et un champ vide masque son bloc.
- **Aucun appel externe hors de `src/lib/adapters/`.** Vérifié par `pnpm verif-adapters`. C'est ce qui permet de tout faire tourner en local sans aucun compte.
- **Le métier n'importe jamais React.** Dépendances : `app → modules → db/lib`. `ui` ne connaît pas `db`.
- **L'unicité du vote est garantie par la base**, par un index unique partiel, jamais par du code applicatif. Les votes ne sont jamais supprimés, seulement invalidés avec motif. Le journal d'audit est en ajout seul, chaîné par hachage.
- **Le vote fonctionne sans JavaScript.** Le bouton Voter poste un formulaire ; le script ne fait que l'habiller d'une modale.
- **Un écran n'est fini qu'à 360 px.** Les maquettes sont à 1440 px ; la recette mobile fait partie de l'étape.
- **Accessibilité AA** : vrais `<button>`, `<a>`, `<label>`, cibles ≥ 44 px (48 px sur les pages candidates), focus visible, icône toujours accompagnée d'un mot, jamais de texte courant sous 16 px.
- Les couleurs et les tailles viennent des tokens (`design/tokens/`). Ne jamais écrire un hex en dur dans un composant.

## Commandes

```bash
pnpm dev                 # développement, http://localhost:3000
pnpm verif               # typecheck + lint + tests + règle des adaptateurs
pnpm test                # tests de domaine (Vitest)
pnpm e2e                 # parcours (Playwright, mobile + ordinateur)
pnpm build               # production
pnpm budget              # budget de performance par route, échoue si dépassé
pnpm db:migrate          # migrations SQL
pnpm db:reset            # vide la base locale et rejoue les migrations
pnpm db:seed             # site sans compétition : archives 2025 seules
pnpm db:seed --demo      # + édition 2026 en pleine finale (exigé par pnpm e2e)
pnpm db:seed --securise   # rallume le second facteur du back-office
pnpm db:test             # crée et migre la base splendide_test
pnpm verif-audit         # vérifie la chaîne de hachage du journal d'audit
pnpm importer-finalistes # remplace les finalistes d'une édition par la liste réelle
pnpm db:preparer-distant # crée le rôle applicatif sur une base gérée (une seule fois)
pnpm db:televerser       # recopie les données locales vers la base distante
```

**`pnpm db:seed --demo` et `pnpm importer-finalistes` se défont l'un l'autre.** Le jeu de données pose vingt « Candidate NN » et des voix fictives, que la recette exige ; l'import les remplace par les vraies finalistes, sans aucune voix. Après un `pnpm e2e`, relancez `pnpm importer-finalistes` pour retrouver la liste réelle. Un parcours ne doit donc **jamais** nommer un slug en dur : `premiereFinaliste()` le lit en base.

## Le produit, en bref

Le back-office a été refondu en décembre 2026 sur une règle : **un écran, une tâche, un bouton**. Il doit être utilisable sans formation, sur téléphone comme sur ordinateur.

- **Trois entrées de menu** : Compétitions, Partenaires, Mon compte. **Un seul rôle**, Administrateur.
- **L'accueil liste les compétitions**, une carte par édition, avec **un seul bouton** par carte — celui que son statut désigne. Le libellé et la cible viennent de `ACTION_STATUT`, dans `src/modules/edition/statut.ts`.
- **Chaque compétition a quatre onglets**, qui sont de vraies adresses : `/admin/competition/{annee}/{finalistes,votes,resultats,configuration}`. L'adresse sans onglet redirige vers celui du statut.
- **Une compétition se crée en trois étapes** (`/admin/competition/nouvelle`), et elle est enregistrée **dès la première** : on peut quitter et reprendre.

### Le statut d'une édition se déduit des dates

Il n'est **pas stocké**. `statutEdition()` le calcule : `brouillon` → `votes_a_venir` → `votes_ouverts` → `votes_clos` → `resultats_publies`. Les deux premières bascules se font donc seules, le jour venu, sans que personne clique et sans tâche planifiée.

- Trois endroits lisent cette règle de la même façon : le service de vote, les écrans, et le déclencheur `votes_fenetre` en base. Il n'y a pas deux vérités qui pourraient se contredire.
- « Ouvrir les votes maintenant » **déplace la date d'ouverture**, il ne pose pas un drapeau. L'onglet Configuration règle les deux dates à la main, pour décaler une fenêtre à l'avance plutôt que de l'ouvrir dans la seconde.
- **L'onglet Configuration ne touche ni à l'année ni aux parts.** L'année est l'adresse de la compétition, côté public (`/edition/2026`) comme au back-office : la changer casserait des liens déjà partagés et le palmarès. Les parts restent dans l'onglet Résultats, où l'on voit le classement se déplacer quand on les change.
- **La règle de la fenêtre est écrite une fois**, dans `validerFenetre()` (`src/modules/admin/configuration.ts`) : l'assistant de création et l'onglet Configuration la partagent. La base pose le même garde-fou, `editions_fenetre_ordonnee`, mais en SQL.
- **Une compétition ne se supprime que si elle n'a jamais existé publiquement** : pas en ligne, pas proclamée, aucune voix, et le mot `SUPPRIMER`. Les trois conditions sont revérifiées dans la route, pas seulement à l'écran. Le dernier verrou est en base : `votes.edition_id` est en `RESTRICT`. La cascade emporte catégories, participations, prix, contenus, médias et anomalies ; les fiches des candidates restent, elles peuvent participer à une autre édition. Le journal d'audit enregistre année, nom et décompte **avant** l'effacement.
- `est_publiee` est l'interrupteur public, séparé des dates : une édition peut être en ligne avec ses votes à venir.
- La proclamation est **manuelle et définitive**. Elle tient aussi lieu d'archivage : une édition proclamée reste au palmarès et plus rien ne la fait bouger.
- **Les candidates sont ajoutées par les admins**, pas par inscription publique. `/candidater` renvoie vers WhatsApp.
- **L'édition vitrine** — celle dont l'accueil montre les chiffres et les lauréates — est la plus récente dont les résultats sont publiés, **y compris l'édition courante elle-même**. Sans cette distinction, un site qui n'a qu'une édition en ligne n'afficherait aucun palmarès (`src/modules/edition/accueil.ts`).

### Ce qu'il faut savoir avant de toucher au vote

- **Une voix par appareil et par jour, toutes catégories confondues** (migration `0013`). Une seule finaliste reçoit la voix du jour : la catégorie reste sur le vote pour le classement, mais elle ne compte plus dans l'unicité. L'appareil est un UUID fabriqué par le serveur, signé et posé en cookie `sp_appareil`. Le votant peut l'effacer, il ne peut pas le forger.
- Le cookie est posé par **le middleware**, parce qu'un cookie ne peut pas l'être pendant le rendu d'une page. Le middleware transmet l'appareil au rendu par l'en-tête `x-sp-appareil`, qu'il **écrase à chaque requête** : sans cela, n'importe qui enverrait l'appareil de son choix et voterait sans limite.
- Le middleware tourne sur Edge : il n'importe que `modules/vote/appareil.ts` (jose et `crypto.randomUUID()`, jamais `node:crypto`).
- L'unicité est portée par l'index `votes_unicite` sur `(edition_id, appareil, jour_vote)` (partiel, `where etat = 'valide' and appareil is not null`). Ne la réimplémentez pas en TypeScript : attrapez la violation et renvoyez « déjà voté ». La vérification applicative ne sert qu'à répondre joliment ; sous charge, deux clics simultanés la franchissent tous les deux et c'est la base qui tranche.
- **L'IP n'est plus une clé d'unicité, seulement un plafond journalier** (`editions.plafond_votes_par_ip_jour`, 40 par défaut). Chez un opérateur mobile ivoirien, des milliers d'abonnés partagent une adresse : une voix par IP privait de vote toutes les votantes du même réseau sauf la première.
- **Le captcha n'est pas branché.** `src/lib/adapters/captcha.ts` existe et n'attend qu'un appel dans `voter()`. Tant qu'il manque, un client sans cookie obtient un appareil neuf à chaque requête : un script peut voter en boucle, freiné seulement par le plafond par IP. **À brancher avant l'ouverture des votes.**
- Un vote hors fenêtre ou sur une édition retirée est refusé par le déclencheur `votes_fenetre`. Le jeu de données et les tests le contournent explicitement par `set local splendide.ignorer_fenetre = 'on'`.
- Le journal d'audit ne s'écrit que par `select audit_append(...)` : le rôle applicatif n'a ni INSERT, ni UPDATE, ni DELETE dessus.
- **Les compteurs de voix sont publics** et ont **leur propre cache** (`voixDeLEdition`, tag `voix`). Ne les rangez pas dans `finalistesPubliees` : il faudrait alors invalider la liste à chaque voix, et le cache s'effondrerait en plein pic de partage. Le compteur accuse donc jusqu'à `CACHE_TTL` de retard, et c'est assumé.
- **Sur une carte, le nombre seul ; sur une fiche, le nombre et la part de sa catégorie.** La liste mélange les catégories depuis qu'elle n'a plus d'onglets : une barre dont l'échelle changerait d'une carte à l'autre — deux Diplômées d'un côté, quinze Autodidactes de l'autre — ferait paraître énorme une poignée de voix. **Aucun rang n'est annoncé pendant le vote** : le score final n'est pas le nombre de voix, le jury en porte une part, et les notes ne sont saisies qu'après la clôture.
- Les fonctions mises en cache (`unstable_cache`) renvoient des **chaînes ISO**, jamais des `Date` : le cache sérialise en JSON. Réhydratez avec `contexteEdition()` / `contexteParticipation()`.
- **Le service de vote lit le cache, pas la base.** Changer une date en base ne suffit pas : il faut attendre que la fiche la serve. C'est ce que font `attendreVote()` et `attendreTexte()` dans les parcours.
- **Une entrée de cache antérieure à une migration donne un résultat faux, pas une erreur.** Après `0009`, la fiche en cache n'avait pas `estPubliee` : le statut se calculait sur `undefined` et le vote était refusé, sans rien dans les journaux. En production un déploiement vide le cache ; en local, arrêtez le serveur et effacez `.next` après une migration.
- Une erreur PostgreSQL remontée par Drizzle a son vrai message dans `e.cause` : utilisez `detailSql()` (`src/lib/erreurs.ts`) plutôt que `e.message`.
- Toute écriture du back-office qui change l'affichage public appelle `invaliderEdition()` : sans cela, l'équipe changerait un réglage et ne verrait rien bouger pendant une minute.

### Le classement et les prix

- **Deux composantes, pas trois.** `public = votes / voix de la 1re de la catégorie × 20 × part publique`, `jury = note sur 20 × part jury`, et le score final les additionne. Le chiffre d'affaires ne pèse plus ; les palmarès déjà proclamés gardent le leur, figé dans `resultats`.
- Les deux parts sont configurables et **la base vérifie que leur somme fait 1** (`editions_somme_parts`). À l'affichage, on arrondit **une** part et on déduit l'autre (`partsEnPourcents()`) : arrondir les deux séparément donne 63 % + 38 % = 101 %.
- **Trois modes d'attribution des prix, et trois seulement** : 1re de la catégorie (`score_global`, demande une catégorie), plus de votes du public (`vote_public_seul`), choix manuel (`decision_organisateur`). Les deux premiers se calculent ; le troisième est stocké dans `prix.laureate_choisie_id`, et une contrainte refuse un choix sur un mode calculé.
- Les notes du jury sont **saisies par l'équipe** : une note sur 20 par finaliste, bornée par la base. Les jurés ne passent plus par la plateforme.
- La proclamation exige trois conditions remplies **et** le mot `PUBLIER`, vérifiés à l'écran et dans `publierResultats()` — une route peut être appelée sans passer par la page. La racine du journal d'audit est figée avec les résultats.
- `resultats.score_*` est en `numeric(8,5)` depuis la migration `0012` : les scores vont jusqu'à 20, et `numeric(6,5)` plafonnait à 9,99999 — toute proclamation échouait sur un dépassement de capacité.

### La base gérée (Supabase)

- **Aucun SDK Supabase dans le projet.** Supabase est un PostgreSQL géré, rien de plus : on s'y connecte avec le pilote `postgres`, les migrations restent écrites à la main, et `pnpm verif-adapters` interdit toujours l'import de `@supabase/*`. C'est ce qui garde la base locale utilisable sans aucun compte, et ce qui permettrait de changer d'hébergeur en changeant une variable.
- **Supabase publie le schéma `public` par une API REST**, lisible avec la clé `anon` — une clé faite pour vivre dans du code de navigateur. Sans verrou, `utilisateurs`, `votes`, `consentements` et le `journal_audit` seraient lisibles et modifiables par quiconque connaît l'URL du projet. La migration `0015` pose trois verrous : aucun droit pour `anon` et `authenticated`, les droits **par défaut** révoqués (sinon chaque table créée ensuite leur serait re-donnée), et RLS partout. **Toute nouvelle table doit refaire ce verrou** : `0015` ne protège que les seize tables existantes.
- **RLS sans politique coupe aussi le site.** Mesuré : `splendide_app` lisait zéro ligne, sans la moindre erreur. `0015` pose donc une politique nominative `site_splendide` par table — `BYPASSRLS` serait l'autre réponse, mais c'est un attribut réservé au superutilisateur, qu'on n'a pas sur une base gérée. Les **droits** restent le vrai garde-fou : une politique n'accorde jamais un INSERT que le rôle n'a pas, et le journal d'audit demeure en lecture seule pour le site.
- **Trois adresses, à ne pas confondre.** Le site passe par le pool en **mode transaction** (port 6543) ; les migrations par le pool en **mode session** (port 5432 du même hôte) ; la connexion directe `db.<projet>.supabase.co` n'est joignable qu'en IPv6 sans l'option payante. `src/db/connexion.ts` déduit de l'URL le TLS et la coupure des requêtes préparées — sur un pool en mode transaction, une requête préparée ne survit pas à la transaction, et le site tombe par intermittence sous charge seulement.
- **Les fichiers déposés vont dans Supabase Storage**, pas à côté du code : `SupabaseStorage` dans `src/lib/adapters/stockage.ts`, deux compartiments (`splendide-public` en lecture libre, `splendide-prive` pour les pièces d'identité), en HTTP sans SDK. L'ancienne cible Cloudflare R2 est abandonnée depuis le 16/12/2026 — un seul fournisseur à suivre. **`STORAGE=local` est refusé en production** par `src/lib/env.ts` : le disque d'un hébergement sans état est éphémère, et une photo y disparaîtrait au déploiement suivant sans la moindre erreur. Les photos des 17 finalistes et les logos des partenaires, eux, vivent dans `public/` et partent avec la compilation : rien de ce qui est déjà en ligne ne dépend du stockage.
- **La compilation interroge la base** : les 20 fiches de vote sont pré-rendues (`generateStaticParams`). `DATABASE_URL` doit donc être lisible au déploiement, pas seulement à l'exécution.
- **`REVOKE … FROM anon` ne suffit pas.** PostgreSQL accorde `EXECUTE` sur les fonctions et `USAGE` sur le schéma `public` à **PUBLIC**, dont tout rôle fait partie : après `0015`, `anon` pouvait encore appeler `audit_append`, en SECURITY DEFINER, donc écrire le journal d'audit avec la seule clé publiable. `0016` révoque de PUBLIC et redonne au seul `splendide_app`. **Toute nouvelle fonction doit refaire ce verrou.**
- **Trois refus que seule la vraie base montre** : le nom d'utilisateur du routeur de connexions porte la référence du projet (`splendide_app.<ref>`, et non `splendide_app`) ; `postgres` n'est pas superutilisateur, donc `ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin` est refusé ; et le `--disable-triggers` de `pg_dump` touche les déclencheurs système des clés étrangères — `session_replication_role = 'replica'` obtient le même silence sans ce droit.
- **`verif-audit` préfère `DATABASE_URL_MIGRATION` à `DATABASE_URL`.** Sur un poste qui porte la base locale et la base de production, on croit vérifier l'une et on vérifie l'autre. Le script annonce maintenant l'hôte qu'il lit : c'est cette ligne qu'il faut regarder, pas le verdict.
- **La suite de la bascule est écrite dans `docs/MISE_EN_LIGNE.md`** : l'ordre des commandes, les variables de la plateforme, les contrôles entre deux étapes et les pannes les plus probables.
- **Le rôle applicatif doit s'appeler `splendide_app`** : la migration `0001` lui accorde ses droits par son nom. `pnpm db:preparer-distant` le crée avec le mot de passe lu dans `DATABASE_URL`, pose les droits par défaut, et refuse tout autre nom.
- `pnpm db:televerser` recopie les **lignes** de la base locale vers la base distante, jamais le schéma : celui-ci vient des migrations. Il refuse une base distante déjà peuplée sans `--forcer`, neutralise le déclencheur de fenêtre de vote le temps de la reprise, et ne transporte pas l'état des migrations. Vérifié sur une base de répétition : seize tables identiques et **chaîne du journal d'audit intacte**.
- **Drizzle saute en silence une migration datée avant la dernière appliquée.** Le migrateur compare les `when` de `drizzle/meta/_journal.json` : une entrée antérieure est considérée comme déjà jouée, et la commande annonce « Migrations appliquées » sans rien faire. Vérifiez toujours le compte de `drizzle.__drizzle_migrations` après avoir ajouté une migration à la main.

### Les comptes du back-office

- `sessionAdmin()` **relit le compte en base** à chaque appel : le cookie est signé mais figé, et le middleware le reconduit à chaque page. Sans cette relecture, couper un accès n'aurait d'effet qu'à l'expiration de la session, jusqu'à huit heures plus tard. Ne « optimisez » pas cette requête sans remettre un autre mécanisme d'invalidation.
- **Un seul rôle.** Il n'y a plus de table de droits : tout compte actif peut tout faire. Ce qui protège, ce sont les mots à saisir, le journal d'audit et le second facteur. Couper l'accès remplace la rétrogradation, et c'est immédiat.
- Le **dernier compte actif** est protégé : il ne peut être ni désactivé ni supprimé. Personne ne coupe son propre accès ni ne supprime son propre compte.
- **Supprimer un compte efface la personne, pas ses écritures.** Aucune clé étrangère ne pointe vers `utilisateurs` : les consentements saisis, les votes invalidés et les résultats publiés gardent l'identifiant d'un compte disparu. D'où trois précautions : l'écran compte ces écritures et les annonce avant de confirmer, le journal d'audit enregistre nom et adresse **avant** la suppression, et la coupure d'accès est présentée comme l'option qui ne perd rien.
- Le second facteur est **personnel** : un admin ne peut pas le poser sur le compte d'un autre. La clé est fabriquée inactive, activée par un vrai code, et retirée seulement contre le mot de passe. Il est **désactivé pendant la recette** ; `pnpm db:seed --securise` le rallume, et il doit l'être avant la mise en ligne.
- Un mot de passe réinitialisé part par l'adaptateur courriel (en développement : `.dev/mail/`) et ne s'affiche jamais à l'écran de celui qui déclenche la réinitialisation.
- La photo de profil passe par le **port de stockage** (`.dev/storage` en local), jamais par `node:fs` en direct. Le format est reconnu à ses **premiers octets**, pas à l'extension : un script renommé `.png` serait servi comme une image. La validation est partagée : `src/lib/securite/image.ts` reconnaît JPEG/PNG/WebP et refuse le SVG (un vectoriel peut porter du script). Photos de profil, logos de partenaires **et** photos de finalistes passent par là.
- `utilisateurs.photo_url` et `photo_reference` sont deux choses : l'URL est ce que l'écran affiche, la référence ce que le port sait relire et supprimer.

### Partenaires

- **Une seule liste** (`partenaires`), affichée partout : il n'y a **pas** de rattachement par édition. L'ordre d'affichage et le rôle (« Parrain ») vivent sur le partenaire lui-même, et toute modification se voit aussitôt (`invaliderPartenaires()`). **Supprimer** (mot `SUPPRIMER`) le retire du site entier, archives comprises. Le pied de page n'affiche que les institutionnels.
- Les logos sont dans `public/partenaires/`, découpés de la planche fournie par ENTREPRISE GOULI-CO (`scripts/decouper-logos.mjs` refait l'opération). Ils ont un fond blanc : sur le fond nuit du pied de page, ils ont besoin de leur propre tuile blanche.
- `/dev-media/<chemin>` sert les fichiers du stockage **local**. Elle répond 404 hors stockage local, n'accepte qu'une liste blanche d'extensions, et ne lit jamais `.dev/private`.

### Conventions d'interface du back-office

- **Ajouter, modifier et supprimer sont des adresses** (`?ajouter=1`, `?modifier=<id>`, `?supprimer=<id>`), pas des fenêtres JavaScript : l'écran marche sans script, le lien se partage et se recharge, et un refus réaffiche le panneau sur le bon élément.
- **Ces adresses peuvent être *présentées* en tiroir ou en modale, et le sont sur Partenaires** : le panneau est rendu par le serveur, l'habillage est une keyframe de `globals.css` (section « Tiroir et modale du back-office »), arrêtée sous `prefers-reduced-motion`. Rien à hydrater. Trois conséquences à connaître :
  - **Sans script, Échap ne ferme pas** et la page reste atteignable au clavier derrière le voile. D'où `role="dialog"` **sans** `aria-modal`, qui prétendrait masquer ce qui ne l'est pas, et les panneaux placés **en tête du DOM**. Le voile est un lien `aria-hidden` + `tabIndex={-1}` : au clavier, ce sont « Fermer » et « Annuler » qui ferment, et ils portent un mot.
  - **Un refus s'affiche dans le panneau ouvert**, jamais au-dessus de la liste : le voile le cacherait, et la personne verrait son formulaire revenir sans savoir pourquoi. La route rouvre donc aussi le tiroir d'ajout (`&ajouter=1`).
  - **Une surcouche ne se met pas dans un `space-y-*`** : cette classe pose une marge haute sur chaque enfant sauf le premier, et sur un `fixed inset-0` cette marge décale le panneau — le haut de l'écran reste à découvert sous le voile.
- **Un refus de validation renvoie la saisie.** Un formulaire qui se vide sur une erreur est la façon la plus sûre de faire détester un back-office.
- **Les onglets sont posés par chaque page, pas par le gabarit** : un gabarit serveur ne connaît pas l'adresse courante, et un composant client qui lirait `usePathname()` priverait d'`aria-current` les visiteurs sans JavaScript.
- Un message passé en `?e=` **ne se redécode pas** : Next décode déjà les paramètres d'URL, et `decodeURIComponent` plante dès que le message contient un « % ». Attention aussi aux deux encodages qui circulent — `URLSearchParams.toString()` écrit `+`, `encodeURIComponent` écrit `%20` ; les deux sont corrects côté serveur, seule une lecture naïve s'y trompe.
- Les actions irréversibles exigent la saisie d'un mot : `PUBLIER` pour proclamer, `RETIRER` pour retirer une édition du site, `SUPPRIMER` pour effacer un compte ou un partenaire. La comparaison **ignore la casse**.
- **Pas de champ de saisie dans une cellule de tableau en défilement** : à 360 px, un `w-[120px]` dans un `overflow-x-auto` déjoue le confinement du conteneur et fait déborder la page entière. Les colonnes restent en affichage seul ; l'édition se fait dans le tiroir.
- Attention aux points de rupture : le preset du design définit `md` à **1024 px** (et `sm` à 768), pas les valeurs par défaut de Tailwind.

### Le site public

- **Le menu principal porte « Accueil »** en première entrée. Le logo y mène aussi, mais le menu mobile est un `<details>` : déplié, le logo n'est plus à l'écran. Attention, le mécanisme `active` de l'en-tête est **inerte sur le site public** : le gabarit `(public)/layout.tsx` passe `'autre'` pour toutes les pages, donc aucune entrée ne s'y souligne jamais. Le réparer suppose que chaque page pose son propre `Header`, comme les onglets du back-office.
- Les pages secondaires ouvrent toutes sur `PageHero` : photo pleine largeur, voile, fil d'Ariane, pilule rose, titre Anton dont la dernière ligne passe en rose. Les finalistes et les pages légales gardent leur en-tête clair, comme la maquette.
- **`/devenir-partenaire` est la page commerciale**, au registre sombre et au vouvoiement. Tout ce qu'elle chiffre vient de la base (`donneesAccueil()`) : les chiffres de l'édition vitrine, les prix et les parts de l'édition en cours, les logos. Les **quatre formules** sont les quatre types de `TYPES_PARTENAIRE` — ce que la page promet et ce que le back-office enregistre sont la même chose — et elles **n'affichent aucun montant** (arbitrage V21 du brief : contreparties publiques, prix dans le dossier).
- **Pas de formulaire de partenariat, et c'est délibéré.** La table `demandes` existe avec les bonnes colonnes, mais **aucun écran du back-office ne la lit** : un formulaire écrirait dans un tiroir que personne n'ouvre. Tant que cet écran n'existe pas, la page mène à WhatsApp, au téléphone et aux bureaux.
- **La FAQ de support de `/contact` doit se relire à chaque changement de règle du vote.** Elle a promis trois semaines durant un « code non reçu » et une voix « dans l'autre catégorie », supprimés par la refonte et par `0013` — sur la page même où l'on vient quand le vote est refusé. Elle est dans le code, donc un test peut la garder ; `/reglement-des-votes`, lui, se compose des réglages réels.
- **Les deux liens de réseaux sociaux du pied de page sont des gabarits** (`https://www.facebook.com/`, `https://www.youtube.com/`), sur toutes les pages. Ne pas les recopier ailleurs : il n'y a qu'un endroit à corriger le jour où les vraies adresses seront connues.
- Tant qu'une photo manque, le bandeau affiche un fond hachuré et, **en développement seulement**, le descriptif de la photo attendue. Fournir la photo = renseigner `photoUrl`. Cinq pages sont servies : `/le-concept`, `/edition/[annee]`, `/candidater`, puis `/devenir-partenaire` et `/palmares`, qui **partagent** `public/pages/ceremonie-certificats.webp` — la remise des certificats 2025, toges noires, écharpes roses et kakémonos ENTREPRISE GOULI-CO. Quatre pages attendent encore une photo : archives, presse, actualités, contact.
- **Sur `PageHero`, une photo est dense sur ordinateur et sourde sur téléphone.** Le bandeau fait 2,6:1 en large et presque 1:2 à 360 px : l'image y est mise à la **hauteur**, donc très agrandie, et le voile est dense dès la mi-hauteur pour tenir 3,3:1 sur l'accent rose. C'est le prix du contraste, et c'est le même sur les cinq pages. Ne pas alléger ce voile sans refaire le calcul ; la vraie réponse serait deux mises en page, comme le bandeau d'accueil.
- **Les photos des finalistes sont les cartes d'ENTREPRISE GOULI-CO**, servies telles quelles depuis `public/finalistes/` : elles portent le numéro en pastille et le nom, la catégorie et la commune incrustés. Le site affiche par-dessus son propre nom et sa propre catégorie, en vrai texte — c'est la version lisible à 360 px et par un lecteur d'écran. Dans le conteneur 4/5, `object-cover` ne retire que 35 px de chaque côté d'une carte de 827 : la pastille et le texte restent entiers.
- **`candidates.ville` porte la commune** de chaque finaliste. Elle est enregistrée mais **affichée nulle part** : les cartes la montrent déjà, et la rendre publique dans le texte du site est une décision qui n'a pas été prise.
- **Le bandeau de l'accueil est un diaporama de quatre photos, entièrement en CSS** : keyframes dans `globals.css` (section « Bandeau d'accueil »), décalage négatif par rang, zoom lent, jauges de progression, arrêt complet sous `prefers-reduced-motion`. **Aucun script** : rien à hydrater, rien au budget de l'accueil, et il tourne quand le JavaScript ne charge pas — même exigence que le bouton Voter. Les quatre vues (photo, point de visée, phrase) sont dans `src/modules/edition/bandeau.ts`.
- **Deux mises en page pour ce bandeau.** Sur téléphone, bande photo en tête puis texte sur fond nuit ; à partir de 1024 px, la photo passe en fond et le texte s'y pose. Un bandeau deux fois plus haut que large demandait un voile si dense pour tenir le contraste du titre que la photo n'y était plus qu'une tache.
- **Le voile porte le contraste, jamais la photo.** Au-delà de 1024 px le côté du texte est couvert à plus de 89 %, ce qui garde l'accent `rose-300` au-dessus de 4:1 même sur une photo entièrement blanche ; `PageHero` est à 86 % dès la mi-hauteur, pour 3,3:1. Ne jamais alléger ces voiles sans refaire le calcul : `rose-300` sur un fond clair tombe très vite sous les 3:1 du grand texte.
- **Le cadrage horizontal se décide au rognage, pas en CSS.** Sur un bandeau large, l'image est mise à la largeur : `object-position` n'a plus aucune prise horizontale, seulement verticale. Une commerçante qu'on veut voir à droite du titre se place avec l'argument `rognage` de `scripts/preparer-images.mjs`, qui prépare les photos de bandeau (recadrage, WebP, encodage dans Chromium, aucune dépendance d'image). `scripts/preparer-photo.mjs` reste pour les détourages à fond transparent.
- **Le bandeau du concept porte la voix de la campagne 2026**, mot pour mot : « Tu dis tu sais vendre non ? / Prouve-le et gagne ! », tirées de l'affiche d'ENTREPRISE GOULI-CO. Le français d'ici porte mieux qu'une reformulation, et c'est la phrase que les candidates ont déjà vue. « Pas un concours de beauté » est passé en sous-titre, pas perdu. La dotation affichée est **la plus élevée de l'édition, prise en base** — jamais écrite dans le texte.
- **Attention aux échos de microcopie entre pages.** « Tu sais vendre ? » était à la fois le titre de `/candidater` et le libellé de la carte de `CtaDouble`, affichée sur l'accueil **et** sur `/le-concept` : la même question trois fois dans un seul clic. La carte dit maintenant « Prête à te lancer ? ». Relire les pages voisines avant de poser une accroche.
- **Deux sources pour le texte du bandeau, et il ne faut pas les confondre.** Le titre, le sur-titre et l'action changent avec la phase : ils viennent de `contenus` (type `texte_phase`, **un par statut**), le code ne portant qu'un repli neutre. Les **quatre phrases du diaporama** ne changent jamais : elles sont dans `src/modules/edition/bandeau.ts`. Elles y sont parce qu'aucun écran du back-office n'édite `contenus` — un texte rangé en base sans écran pour le relire vieillit sans que personne le voie, comme l'a montré la FAQ réparée par `0014`. À déplacer en base le jour où cet écran existe.
- **La FAQ publiée vit en base** (`contenus`, type `faq`), pas dans le code : `FAQ_VOTE_PAR_DEFAUT` (`src/modules/edition/modele.ts`) ne sert qu'aux éditions neuves. Changer une réponse pour une édition déjà créée demande donc une migration — c'est ce qu'a fait `0014`, après que la FAQ eut promis pendant tout le mois un « code sur WhatsApp » qui n'existait plus.
- **Le règlement des votes est composé à partir des réglages réels** de l'édition : fenêtre, parts, plafond par IP. Changer un réglage en back-office change le règlement publié. Ne jamais y écrire une règle en dur.
- Les zones et les étapes ne sont plus des données : elles vivent dans `editions.description`, en texte libre.

## Recette

- `pnpm e2e` **exige le jeu de données `--demo`** : les parcours supposent une finale en cours. `pnpm db:seed` seul remet le site sans compétition et fait échouer la suite.
- `pnpm e2e` lance son propre serveur sur le port 3010 avec `CACHE_TTL=1` : il ne touche pas au `pnpm dev` de la personne. La suite est sérialisée (`workers: 1`) parce que plusieurs fichiers écrivent dans la même base.
- **N'attendez jamais un délai, attendez une condition.** `attendreVote()` et `attendreTexte()` (`e2e/aide-vote.ts`) interrogent la page jusqu'à ce qu'elle serve l'état voulu. Des pauses fixes tenaient pour un fichier seul et échouaient dès que deux se suivaient — sur un test différent à chaque fois, la signature d'une attente mal fondée.
- **Un parcours qui change un réglage le remet comme il l'a trouvé**, et un parcours qui crée une donnée la supprime. Sinon le fichier suivant échoue pour une raison qui n'a rien à voir avec ce qu'il vérifie.
- Les budgets de temps sont larges (`timeout: 60_000`, `expect: { timeout: 15_000 }`) parce que le serveur de recette est un `next dev` qui **compile** chaque écran au premier passage. Ce n'est pas de la lenteur applicative.
- `pnpm budget` construit dans `.next-budget/` : sinon il écrase le `.next` du serveur de développement, qui tombe en plein travail.

Next.js reste en **15.5.x** pendant toute la préparation de la finale : la version 16 renomme `middleware.ts` en `proxy.ts` et remplace `unstable_cache` par `use cache`, deux API sur lesquelles repose la stratégie de cache. Migration prévue après la finale, avec le codemod officiel.
