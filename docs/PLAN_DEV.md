# Plan de développement local — Splendide Compétition

Compagnon de `ARCHITECTURE.md`. Objectif : un site complet qui tourne sur la machine, sans aucun compte externe, prêt à être mis en ligne par simple changement de variables d'environnement.

Unité d'estimation : jour-homme (j). Total **61 j** conforme au brief §15.1, redécoupé en 10 lots livrables et vérifiables un par un.

---

## Lot 0 — Mise en place (2 j) · ✅ fait le 8 novembre 2026

| Étape | Détail |
| --- | --- |
| 0.1 | `git init`, premier commit, `.gitignore` (`.env*.local`, `.dev/`, `.next/`, `node_modules/`) |
| 0.2 | Copier `splendide-competition-design/` → `design/` (lecture seule), supprimer les `.DS_Store` |
| 0.3 | `CLAUDE.md` racine : « Le design est dans `design/` : lire `design/CLAUDE.md` avant toute tâche d'interface. Le métier est dans `docs/DESIGN_BRIEF.md`. L'architecture dans `docs/ARCHITECTURE.md`. » |
| 0.4 | `pnpm create next-app` (App Router, TS strict, Tailwind 3), brancher `design/tokens/tailwind.preset.js`, importer `tokens.css` dans `globals.css` |
| 0.5 | `next/font/local` sur les WOFF2 de `design/assets/fonts`, logos optimisés dans `public/` |
| 0.6 | `createdb splendide_dev`, rôle applicatif `splendide_app` aux droits restreints, `.env.local` |
| 0.7 | Vitest + Playwright + ESLint + Prettier, scripts `pnpm db:*`, `pnpm test`, `pnpm e2e`, `pnpm budget` |

**Vérification** : faite. `pnpm verif` passe (typecheck, lint, 18 tests, règle des adaptateurs), `pnpm e2e` passe (4 scénarios, mobile et ordinateur : Anton chargée, `--rose-500` à `rgb(230, 0, 126)`, aucun débordement horizontal à 360 px), `pnpm build` et `pnpm budget` passent. La page vivante du design system est à `/socle`.

**Écart relevé au passage** : le socle React + Next pèse 102 Ko gzip, donc le plafond de 100 Ko de JavaScript du brief était inatteignable. Budget recalé (brief §12.3) et garantie déplacée : le vote doit fonctionner sans JavaScript, le bouton Voter étant un lien vers une page de saisie que le script transforme en modale.

---

## Lot 1 — Base de données et socle (5 j) · ✅ fait le 8 novembre 2026

| Étape | Détail |
| --- | --- |
| 1.1 | `src/db/schema.ts` : les 21 tables de `data-model.md`, énumérations comprises |
| 1.2 | Migration SQL manuelle n° 1 : contrainte `poids = 1`, **index unique partiel des votes**, uniques de `participations`, `notes`, `consentements`, déclencheur de fenêtre de vote |
| 1.3 | Migration n° 2 : fonction `audit_append()` (verrou consultatif + chaîne SHA-256), révocation de `UPDATE`/`DELETE` sur `journal_audit`, `scripts/verif-audit.ts` |
| 1.4 | `src/lib/env.ts` (Zod), `src/lib/adapters/` avec les 8 ports et leurs implémentations locales |
| 1.5 | `src/lib/format/` : dates au fuseau Abidjan, `jour_vote`, montants FCFA avec espaces insécables, téléphone E.164 + indicatifs |
| 1.6 | Jeu de données : édition 2025 archivée (palmarès réel du brief), édition 2026 en cours avec 20 finalistes de remplacement, 2027 en brouillon, votes et anomalies fictifs pour le back-office, 5 jurés, 3 comptes admin |
| 1.7 | `Header` et `Footer` (clair, sombre, compact) d'après `design/screens/png/Header.png` et `Footer.png` |

**Vérification** : faite. `pnpm db:reset && pnpm db:seed` reconstruit les trois éditions. 23 tests d'intégration prouvent les garde-fous sur une base dédiée (`splendide_test`), chacun dans une transaction annulée : second vote du même numéro refusé par l'index, vote dans l'autre catégorie accepté, vote du lendemain accepté, vote invalidé qui libère la place sans disparaître, invalidation sans motif refusée, vote hors fenêtre et hors phase refusés, chaîne d'audit vérifiée et falsification détectée, rôle applicatif incapable d'écrire dans le journal autrement que par `audit_append`, note non modifiable après validation, pondération dont la somme n'est pas 1 refusée. `pnpm verif-audit` valide la chaîne. 14 parcours Playwright couvrent l'en-tête, le pied de page et le menu mobile **script désactivé**.

---

## Lot 2 — Parcours de vote ⭐ (12 j) · ✅ fait le 8 novembre 2026

Le lot critique. Rien d'autre ne démarre avant qu'il soit recetté.

| Étape | Détail | Écrans de référence |
| --- | --- | --- |
| 2.1 | Primitives : `Button`, `Badge`, `Chip`, `SegmentedTabs`, `FormField`, `Modal` | `design/docs/COMPONENTS.md` |
| 2.2 | `CandidateCard` (5 modes) et page `/edition/[annee]/finalistes` : onglets catégorie, puces zone, état vide, variante non publiée | `Finalistes`, `M-Finalistes`, `CandidateCard` |
| 2.3 | Page `/vote/[slug]` statique : bandeau, badges, présentation, `VideoFacade`, `ShareRow`, autres finalistes | `Fiche-candidate`, `M-Fiche` |
| 2.4 | `opengraph-image.tsx` : photo + « Vote pour {Prénom} » + logo, ≤ 300 Ko, empreinte dans l'URL | brief §13.1 |
| 2.5 | `modules/vote` : règles, normalisation du numéro, fenêtre, « déjà voté », idempotence | — |
| 2.6 | `POST /api/vote/otp` et `/api/vote/confirm` + `GET /api/vote/etat` | architecture §6 |
| 2.7 | `VoteFlow` : `PhoneStep`, `OtpStep` (collage, minuterie, repli SMS), `ConfirmStep` + bandeau de dev affichant le code | `M-Vote-numero`, `M-Vote-code`, `M-Vote-merci` |
| 2.8 | `VoteButton` : les 8 états, barre collante mobile, îlot d'état client | `M-Etats-vote` |
| 2.9 | Anti-fraude : limiteur, score d'anomalie, IP tronquée, empreinte légère, journalisation | brief §6.7 |
| 2.10 | Les 12 messages d'erreur, au mot près | brief §6.5, §11.2 |

**Vérification** : faite. Les dix scénarios obligatoires passent, plus quatre ajoutés en chemin :

| # | Scénario | État |
| --- | --- | --- |
| 1 | Vote complet en quatre interactions | ✅ |
| 2 | Double appui : un seul vote | ✅ |
| 3 | Trois codes faux puis blocage | ✅ |
| 4 | Code expiré | ✅ |
| 5 | Deuxième vote du jour refusé, avant tout envoi | ✅ |
| 6 | Vote dans l'autre catégorie accepté | ✅ |
| 7 | Session de 30 jours : les deux étapes sautent | ✅ |
| 8 | Indicatif hors liste refusé **avant** l'envoi du code | ✅ |
| 9 | Réseau coupé puis reprise | ✅ |
| 10 | Votes fermés pendant le parcours | ✅ |
| 11 | Limitation de débit par connexion *(ajouté)* | ✅ |
| 12 | Deux votes simultanés : l'index unique tranche *(ajouté)* | ✅ |
| 13 | **Parcours complet sans JavaScript** *(ajouté)* | ✅ |
| 14 | Code faux sans JavaScript *(ajouté)* | ✅ |

**Budget** : `/vote/[slug]` à 116,3 Ko de JS gzip pour 125 autorisés, 5,6 Ko de CSS pour 20. Les 20 fiches sont pré-rendues.

**Trois défauts trouvés par les tests, pas par la relecture** : la troncature d'IP produisait une adresse IPv6 invalide en local ; la détection de la violation d'unicité ne regardait pas la cause de l'erreur Drizzle, donc une double voix serait devenue une erreur 500 ; le limiteur refusait la dernière demande autorisée, soit une votante sur cinq bloquée à tort.

---

## Lot 3 — Site public (8 j) · ✅ fait le 8 novembre 2026

| Étape | Détail |
| --- | --- |
| 3.1 | `PhaseHero`, `Countdown`, `StepTimeline`, `StatCard`, `PrizeCard`, `WeightBar`, `QuoteBlock`, `FaqItem`, `PartnerGrid`, `CtaDouble` |
| 3.2 | Accueil version active, 4 phases, textes issus de `contenus` |
| 3.3 | Accueil version terminée, 2 phases, bandeau secondaire 2027 |
| 3.4 | `/le-concept`, `/edition/[annee]` (ancre `#classement`, demi-finale désactivable, jury masqué si non publié) |
| 3.5 | `/contact` (4 motifs, FAQ « problème pour voter ») et les 4 pages légales avec sommaire ancré, version datée, impression |
| 3.6 | Accueil mobile `M-Accueil` et recette 360 px de tout le lot |

**Vérification** : faite. Six parcours Playwright changent la phase en base et vérifient que l'accueil suit : inscriptions ouvertes (appel à s'inscrire, pas de compte à rebours, pas de bouton Voter dans l'en-tête), compétition en cours, votes clos (cartes en « Voir la fiche »), résultats (lauréates en avant), hors saison (repli neutre), et la fiche candidate qui suit la même phase. Trois parcours de plus vérifient qu'aucun lien de l'en-tête ou du pied de page ne mène à une page absente, et qu'aucune page ne déborde à 360 px.

**Ajout hors périmètre, assumé** : `/palmares`, `/archives` et cinq pages d'attente (`/candidater`, `/devenir-partenaire`, `/actualites`, `/presse`, `/jury`). La navigation du design pointe vers ces sections : les laisser en 404 aurait été un défaut livré. Le palmarès et les archives s'appuient sur les données réelles de 2025 ; les cinq autres seront remplacées aux lots 4 et 6.

---

## Lot 4 — Espace jury (5 j) · ✅ fait le 8 novembre 2026

Lien magique, liste avec progression et filtres, fiche de notation (vidéo à reprise mémorisée, 6 critères notés avec coefficient, brouillon automatique toutes les 20 s), `ConfirmDialog` de validation définitive, état verrouillé, récapitulatif et export PDF, relances à J-3 et J-1 via `Mailer`.

**Vérification** : faite, neuf parcours. Un juré affecté à une seule catégorie reçoit un 404 sur une finaliste de l'autre, même en forgeant l'URL, et elle n'apparaît pas dans sa liste. Un second juré ouvrant la même fiche voit une grille vierge. Le lien d'invitation ne fonctionne qu'une fois. Une adresse inconnue produit le même message qu'une adresse connue. Le brouillon survit au rechargement. La validation passe par une confirmation explicite, puis les notes sont figées. Et tout le parcours fonctionne **sans JavaScript**, confirmation comprise.

**Trois défauts trouvés en chemin** : le renouvellement de session posait un cookie pendant le rendu d'une page, ce que Next interdit — il est passé dans le middleware, ce qui protège aussi toutes les routes privées ; sans JavaScript, le bouton « Valider définitivement » restait désactivé pour toujours, parce que son état était calculé côté client ; et la confirmation sans JavaScript arrivait sur un second formulaire qui ne repostait pas la grille, donc valider aurait effacé le brouillon — les valeurs reçues complètent désormais celles déjà enregistrées.

**Deux écarts assumés** : l'export PDF du récapitulatif passe par l'impression du navigateur plutôt que par un générateur embarqué — une dépendance lourde pour trois usages par an. Les relances à J-3 et J-1 sont un script (`pnpm jury:relancer`) à brancher sur une tâche planifiée au lot 9 : il n'y a pas d'ordonnanceur en local.

---

## Lot 5 — Back-office (9 j) · ⬣ en grande partie fait le 8 novembre 2026

| Étape | Détail |
| --- | --- |
| 5.1 | `AdminNav`, gabarit, connexion mot de passe + TOTP, `DataTable`, `Stepper`, `ConfirmDialog`, `Switch` |
| 5.2 | Tableau de bord : interrupteur des votes (saisie `CLOTURER`), choix de phase, 6 indicateurs, votes par heure, anomalies, top 5, avancement du jury |
| 5.3 | Éditions : liste, cycle de vie, création d'une édition par reprise de la précédente, mise en ligne et retrait |
| 5.4 | Paramètres de l'édition : pondération avec contrôle de somme, règles de vote, phases activables, contrôle de cohérence |
| 5.5 | Votes : anomalies, tableau (4 derniers chiffres seulement), filtres, export CSV, invalidation par lot motivée |
| 5.6 | Résultats : gel → jury → vérification → publication, tableau par catégorie, écart rang public / jury, racine d'audit |
| 5.7 | Clôture d'édition en 8 étapes séquentielles (saisie `CLOTURER 2026`), suppression des pièces d'identité, archivage |
| 5.8 | Écrans non maquettés (brief §8.2) : candidates et participations, jury, paramètres (utilisateurs, mon profil, sécurité), **partenaires (liste unique, logos, ordre)**, contenus, demandes, journal d'audit |

**Fait** : 5.1 (connexion mot de passe + second facteur, navigation en deux groupes à onglets — Compétition et Paramètres —, rôles), 5.2 (tableau de bord et interrupteur des votes), 5.3 (création d'une édition, sélection de l'édition travaillée, mise en ligne et retrait), 5.4 (paramètres de l'édition : pondération contrôlée, fenêtre de vote, compteurs, étapes activables), 5.5 (votes, anomalies, invalidation motivée par lot, export CSV), 5.6 (calcul, contrôle et publication des résultats), plus les écrans Candidates, Jury et Paramètres.

**Écart assumé sur 5.3** : l'assistant de lancement est un **écran unique** à cinq groupes de champs, pas un cheminement en onze étapes. Même matière, moins de cérémonie : l'équipe crée l'édition en reprenant d'un clic ce qui ne change pas d'une année à l'autre (catégories, étapes, prix, grille du jury, textes de bandeau, partenaires), puis affine dans les paramètres, qui existaient déjà. Un assistant pas à pas reste possible si l'usage le réclame ; la fonction métier, elle, est faite et testée. La saisie `LANCER 2027` est remplacée par une séparation plus sûre : l'édition naît **brouillon**, invisible du public, et la mise en ligne est une action distincte.

**Reste** : 5.7, la séquence de clôture en 8 étapes. Elle ne sert pas avant la finale : on clôture **en février**. L'écran Partenaires du 5.8 est fait (liste unique, logos téléversés, ordre et rôle affiché ; pas de rattachement par édition) ; contenus, demandes et journal restent au périmètre d'après la finale.

**Vérification** : faite, onze parcours. Aucune page du back-office n'est atteignable sans session. Le mot de passe seul ne suffit pas : le second facteur est exigé et un code faux est refusé. Fermer les votes sans saisir CLOTURER ne change rien ; avec le mot exact, le site public bascule immédiatement, parce que l'écriture invalide le cache. Un vote invalidé reste en base, marqué et motivé, et le compteur suit. L'export CSV ne contient aucun numéro complet. La publication des résultats est bloquée tant que les trois conditions ne sont pas remplies. Clore la notation verrouille les notes validées — et le déclencheur refuse ensuite de les rouvrir, y compris à un administrateur. Un éditeur de contenus ne peut pas changer la phase. Couper l'accès d'un compte prend effet immédiatement, même sur une session déjà ouverte : le rôle et l'accès sont relus en base à chaque page, pas lus dans le cookie. Personne ne peut changer son propre rôle ni se désactiver. Le second facteur ne s'active qu'avec un vrai code, et ne se retire qu'avec le mot de passe. Une photo de profil se téléverse, se remplace — l'ancienne est effacée — et se retire ; un fichier qui n'est pas une image est refusé même nommé « .png », et la route qui sert les fichiers locaux refuse la traversée de chemin comme les extensions hors liste blanche. Créer une édition la pose en brouillon avec ses catégories, ses sept étapes, ses prix, sa grille de jury et ses textes repris de l'année précédente — l'année étant rafraîchie dans les textes copiés ; le site public l'ignore jusqu'à la mise en ligne, et l'année déjà prise comme la pondération qui ne fait pas 100 % sont refusées.

---

## Lot 6 — Partenaires, palmarès, archives, actualités (5 j)

`/devenir-partenaire` en registre sombre (formulaire validé champ par champ, succès, repli téléphone, téléchargement du dossier), `/palmares` avec sélecteur d'édition et affichage conditionné aux consentements, `/archives` et `/edition/2025`, `/actualites` et `/presse`, `EligibilityWizard` et `/candidater` avec lien `wa.me` prérempli.

**Vérification** : retirer un consentement en base fait disparaître le champ correspondant, sans texte de remplacement.

---

## Lot 7 — Partage, référencement, mesure, performance (4 j)

Open Graph vérifié sur appareils réels, `?src=` propagé et attribué au vote, `navigator.share` avec replis, `sitemap.xml`, `robots.txt`, données structurées `Event` / `VideoObject` / `Organization` (`Person` seulement avec consentement), `noindex` sur `/jury` et `/admin`, les 11 événements d'analytics derrière l'adaptateur, Web Vitals terrain, budget de performance en intégration continue.

---

## Lot 8 — Recette, sécurité, documentation (5 j)

Recette des 45 captures à 360 px et à 1440 px, revue d'accessibilité AA (contrastes, focus, clavier, lecteur d'écran sur le parcours de vote), en-têtes de sécurité et CSP, scénario de charge k6 écrit, `README` d'exploitation, guide d'une page pour l'équipe ENTREPRISE GOULI-CO, procédure d'astreinte de soirée de finale.

---

## Lot 9 — Mise en ligne (3 j, plus tard)

Création des comptes (hébergeur, base, Redis, Cloudflare, WhatsApp Business, SMS, Resend, Plausible), bascule des 8 adaptateurs par variables d'environnement, migrations sur la base en ligne, domaine et certificats, plafonds de dépense OTP et alertes, sauvegardes horaires et restauration testée, test de charge, liste de contrôle du brief §15.4.

---

## Ordonnancement

```
Lot 0 ─ Lot 1 ─┬─ Lot 2 ⭐ ──────────────┬─ Lot 7 ─ Lot 8 ─ (Lot 9)
               ├─ Lot 3 ─────────────────┤
               ├─ Lot 4 ─────────────────┤
               └─ Lot 5 ─ Lot 6 ─────────┘
```

Lots 3, 4 et 5 sont parallélisables une fois le lot 2 recetté. Les lots 2 et 5 sont les seuls à ne tolérer aucun raccourci : l'un porte la crédibilité du vote, l'autre l'autonomie de l'équipe.

| Jalon local | Contenu | Cumul |
| --- | --- | --- |
| **J-A** | On peut voter en local de bout en bout | 19 j |
| **J-B** | Site public complet, 6 phases | 27 j |
| **J-C** | Jury et back-office opérationnels | 41 j |
| **J-D** | Toutes les pages, recette et budget tenus | 58 j |
| **J-E** | En ligne | 61 j |

---

## Règles de travail

1. **Jamais de valeur métier en dur.** Zones, catégories, prix, pondérations, règles, textes de phase : en base. Un `[date]` ou `[Montant]` de maquette devient une donnée, et un champ vide masque son bloc.
2. **Les styles inline des maquettes ne sont pas copiés.** On recrée avec les tokens et les composants ; le HTML statique sert à lire les valeurs exactes et les textes.
3. **Un écran n'est fini qu'à 360 px.** Les maquettes sont à 1440 px ; la recette mobile fait partie de l'étape, pas d'une passe ultérieure.
4. **Un lot n'est fini que si ses tests passent.** Le lot 2 a dix scénarios obligatoires.
5. **Tout appel externe passe par `src/lib/adapters/`.** Vérifié automatiquement.
6. **Commit par étape**, message en français, référence au lot et à l'écran.

---

## Décisions arrêtées (8 novembre 2026)

| # | Question | Décision |
| --- | --- | --- |
| A | Édition cible et date | **Finale digitale encore devant nous. Date de travail : ouverture des votes le mercredi 20 janvier 2027**, clôture proposée le 3 février `[À CONFIRMER]`. Lot 2 prioritaire. Voir le calendrier ci-dessous. |
| B | Accès base | **Drizzle + migrations SQL écrites à la main.** Index unique partiel, déclencheurs, fonction d'audit chaînée et révocations de droits sont écrits en SQL. |
| C | Hébergement visé | **Vercel + Neon** (Postgres nu, maximum de portabilité). Conséquence : le stockage des fichiers privés (pièces d'identité) n'est pas fourni par la base — voir `ARCHITECTURE.md` §1. |
| D | Dépôt distant | Dépôt privé dès le lot 0 : les commits valent sauvegarde, même sans mise en ligne. |

## Conséquences de ces décisions

- Le **lot 2 ne peut pas être raccourci** : c'est lui qui porte l'échéance. Ses dix scénarios Playwright sont bloquants.
- **Le périmètre complet ne tient pas dans le temps disponible** (voir le calendrier) : il est scindé en « avant la finale » et « après la finale ».
- **Validation WhatsApp Business à lancer dès maintenant** : c'est le délai externe le plus long et il ne dépend pas du code. En attendant, `ConsoleOtpSender` ne bloque rien.
- Neon n'offrant pas de stockage de fichiers, les pièces d'identité iront sur un stockage objet séparé (Cloudflare R2 recommandé, puisque Cloudflare est déjà au programme pour le CDN et Turnstile). En local, `LocalFileStorage` dans `.dev/private/`.
- Postgres nu : le cloisonnement du jury est assuré par `modules/jury` et testé par Playwright ; la sécurité au niveau des lignes reste possible sur Neon mais n'est pas la première ligne de défense.

---

## Calendrier — ouverture des votes le 20 janvier 2027

Date de travail arrêtée le 8 novembre 2026, à confirmer par ENTREPRISE GOULI-CO (V5). Elle vit dans `regles_de_vote.ouverture` et dans `phases` : la changer est un réglage de back-office, pas un déploiement.

### Compte à rebours

| | |
| --- | --- |
| Aujourd'hui | dimanche 8 novembre 2026 |
| Mise en ligne, votes fermés | **mercredi 13 janvier 2027** (règle du brief : J-7 minimum) |
| **Ouverture des votes** | **mercredi 20 janvier 2027** |
| Clôture proposée | mercredi 3 février 2027 (14 jours) `[À VALIDER]` |
| Jours ouvrés disponibles d'ici la mise en ligne | **40** (du 9 novembre au 8 janvier, hors 24 décembre – 1er janvier) |
| Jours de développement du périmètre complet | **43** |
| **Écart** | **−3 jours, sans aucune marge pour un retard de contenus** |

### L'arbitrage qui en découle

Le périmètre complet ne tient pas. Plutôt que de rogner partout, on gèle deux listes.

**Avant la finale — 35 j de développement** : lots 0, 1, 2, 3, 4, le lot 5 réduit (tableau de bord, éditions et assistant, paramètres, votes et anomalies, résultats, clôture, **candidates et participations**, **comptes jury**), lot 7 et lot 8.

**Après la finale — 8 j** : partenaires, contenus, demandes et journal d'audit en back-office (consultables en SQL d'ici là), page *Devenir partenaire*, archives riches, actualités et kit presse, palmarès 2026 enrichi.

Ce que cela veut dire concrètement : le **20 janvier, on peut voter, le jury peut noter, l'équipe peut tout piloter** ; la page partenaire et l'espace presse arrivent en février. C'est l'ordre de priorité du brief §2 respecté à la lettre — faire voter d'abord.

### Jalons datés

| Jalon | Date | Ce qui doit être vrai ce jour-là | Contenu attendu d'ENTREPRISE GOULI-CO |
| --- | --- | --- | --- |
| **J0** | lundi 9 novembre | Lot 0 démarré | Logos vectoriels et charte |
| **J1** | vendredi 13 novembre | Tokens, polices, `Header`, `Footer`, base, migrations, jeu de données | — |
| **J2** | vendredi 27 novembre | **On peut voter en local de bout en bout**, 10 scénarios passés, budget de performance tenu | Photos, vidéos et présentations des 20 finalistes |
| **J3** | vendredi 11 décembre | Site public complet, 6 phases, recette 360 px | Calendrier daté, prix 2026, textes légaux |
| **J4** | mardi 22 décembre | Espace jury et back-office recettés | Liste du jury, consentements signés |
| — | 24 décembre → 1er janvier | Pause | — |
| **J5** | vendredi 8 janvier | Test de charge, revue de sécurité, accessibilité AA | Règlement validé par le juriste |
| **J6** | **mercredi 13 janvier** | **Mise en ligne, votes fermés.** Comptes externes actifs, plafonds OTP configurés | Formalité ARTCI accomplie |
| **J7** | **mercredi 20 janvier** | **Ouverture des votes.** Astreinte en place | Finalistes publiées |
| **J8** | mercredi 3 février | Clôture, gel, vérification, puis proclamation | — |

### Réglages de recette à rallumer avant l'ouverture

| Réglage | Où | État |
| --- | --- | --- |
| Vérification du vote par code | `regles_de_vote.exige_otp`, écran Éditions | **désactivé** |
| Second facteur du back-office | `utilisateurs.deux_facteurs_actif` | **désactivé** |

Le tableau de bord affiche un encart tant que l'un des deux est éteint. `pnpm db:seed --securise` rétablit les deux d'un coup. Sans eux, n'importe quel numéro — même pas le sien — permet de voter : c'est tenable pour des essais, pas pour une finale dotée d'un million de francs.

### Les trois choses qui doivent partir cette semaine

1. **Validation du compte WhatsApp Business** : c'est le délai externe le plus long et il ne dépend pas du code. S'il n'aboutit pas avant le 13 janvier, le SMS devient le canal primaire — à budgéter différemment.
2. **Confirmation de la date du 20 janvier** et de la date de la cérémonie.
3. **Photos, vidéos et présentations des finalistes** : attendues au J2, le 27 novembre. C'est le contenu qui bloque le lot 2.
