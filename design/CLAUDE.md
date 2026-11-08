# Splendide Compétition — dossier de design (instructions pour Claude Code)

Ce dossier contient tout le design du site Splendide Compétition (compétition commerciale féminine portée par Gouli & Co, Côte d'Ivoire). Il sert de référence pour développer le site. Il est copié dans le dépôt sous `design/`. Lis ce fichier avant de coder un écran.

> **Un seul exemplaire des documents métier.** `DESIGN_BRIEF.md`, `data-model.md` et `sitemap.mmd` vivent à la racine du dépôt dans `docs/`, pas ici : ils évoluent avec le projet. Ce dossier ne garde que ce qui décrit le design (`SCREENS.md`, `COMPONENTS.md`, tokens, captures, sources, polices et logos). Voir aussi `../docs/ARCHITECTURE.md` et `../docs/PLAN_DEV.md`.

## Où trouver quoi

| Besoin | Fichier |
| --- | --- |
| Règles métier, parcours, contraintes, MVP | `../docs/DESIGN_BRIEF.md` (source de vérité fonctionnelle) |
| Tables, champs, contraintes PostgreSQL | `../docs/data-model.md` |
| Arborescence et routes | `../docs/sitemap.mmd` |
| Inventaire des écrans : route, états, données, interactions | `docs/SCREENS.md` |
| Composants à créer, props, états | `docs/COMPONENTS.md` |
| Couleurs, typo, espacements, rayons | `tokens/tokens.css`, `tokens/tokens.json`, `tokens/tailwind.preset.js` |
| À quoi ressemble un écran | `screens/png/<Écran>.png` (pleine page) ou `screens/png-slices/` (tranches lisibles) |
| Valeurs exactes (tailles, marges, couleurs, textes) | `screens/html/<Écran>.html` (HTML statique rendu, ouvrable dans un navigateur) |
| États interactifs, données de démo, logique d'écran | `source-dc/<Écran>.dc.html` (bloc `<script type="text/x-dc">` en fin de fichier) |
| Logos, polices | `assets/logos/`, `assets/fonts/` |

Ordre de priorité en cas de conflit : `../docs/DESIGN_BRIEF.md` > `SCREENS.md` > captures > HTML statique.

## Stack retenue par le brief (§12)

- Next.js (App Router) + TypeScript, rendu statique des pages publiques (ISR 60 s), routes serveur pour le vote.
- PostgreSQL managé (Supabase ou Neon), Redis (Upstash) pour limites et compteurs, Cloudflare (CDN, Turnstile).
- OTP WhatsApp Business Cloud API, repli SMS. Vidéos YouTube derrière une façade cliquable.
- Back-office sur mesure dans le même projet. Analytics sans cookie (Plausible).
- Styles : tokens en variables CSS + preset Tailwind fourni (choix proposé, non imposé par le brief).

## Comment traduire les maquettes en code

1. **Ne copie pas les styles inline des fichiers HTML.** Ils sont générés par l'outil de maquette. Recrée chaque écran avec les composants de `docs/COMPONENTS.md` et les tokens. Le HTML statique sert à lire les valeurs exactes et les textes.
2. **Les textes entre crochets sont des données ou des contenus à fournir** : `[date]`, `[Nom]`, `[Montant]`, `[x]`, `[Prénom Nom]`. Ils viennent de la base (édition, participations, prix, résultats) ou du back-office (contenus). N'invente jamais de valeur de remplacement en production : un champ vide masque son bloc (brief §5).
3. **Les cadres hachurés sont des emplacements d'images** (photo 4:5, 16:9, 1:1). En production : `next/image`, AVIF/WebP, `srcset` 360/720/1080, `width`/`height` déclarés, chargement différé sauf l'image LCP.
4. **Les chiffres du back-office sont fictifs** (signalés « Données fictives » sur les écrans).
5. **Les réglages des maquettes deviennent des états pilotés par la base** : la phase de l'édition (`editions.phase_courante`) pilote l'accueil, l'état du vote pilote la fiche candidate, etc. Voir `SCREENS.md`.
6. Les fichiers `*--variante.html/png` montrent un autre état du même écran (ex. `Accueil-active--votes-clos`).

## Règles non négociables

- Site en français. Tutoiement pour le grand public et les candidates, vouvoiement pour les partenaires, le jury et le back-office.
- Fiche candidate `/vote/[slug]` : budget mesuré de `../docs/DESIGN_BRIEF.md` §12.3 (≤ 125 Ko de JS gzip, ≤ 265 Ko à la première visite), **LCP ≤ 2,5 s en 3G**, et **le vote doit fonctionner sans JavaScript** : le bouton Voter est un lien vers une page de saisie, que le script transforme en modale. Bouton visible sans défiler, 56 px de haut, collant au défilement sur mobile.
- Accessibilité WCAG 2.1 AA : vrais `<button>`, `<a>`, `<label>` ; cibles ≥ 44 px (48 px pages candidates) ; focus visible ; jamais de texte normal en `--rose-500` sur blanc (utiliser `--rose-600`) ; jamais de `--rose-500` en texte sur `--nuit-900` (utiliser `--rose-300`) ; icône toujours accompagnée d'un mot.
- Aucun texte courant sous 16 px sur le site public. Montants avec espaces insécables (`1 000 000 FCFA`), espace insécable avant `?`, `!`, `:`.
- Icônes : jeu Lucide (trait 2 px). Aucune couronne, paillette ou code de concours de miss.
- Tout ce qui varie d'une édition à l'autre est en base, jamais en dur : zones, catégories, phases, prix, critères, pondération, règles de vote, textes de phase.
- Unicité du vote garantie par l'index unique partiel de la base (`data-model.md` §3.12). Votes jamais supprimés, seulement invalidés avec motif. Journal d'audit en ajout seul, chaîné par hachage.
- Affichage public conditionné aux consentements (`consentements`) : nom et photo, vidéo, niveau d'études, chiffre d'affaires.
- Pas de compteur de votes public par défaut. Le jury ne voit jamais les votes, les autres notes ni le classement.
- Actions irréversibles du back-office : confirmation par saisie d'un mot (`CLOTURER`, `LANCER 2027`, `CLOTURER 2026`) et trace nominative au journal.

## Ordre de développement conseillé (lots du brief §15)

1. Socle : Next.js, tokens, polices, `Header`, `Footer`, modèle de données et migrations.
2. Lot critique : `Finalistes`, `Fiche-candidate`, parcours de vote mobile (`M-Vote-*`, `M-Etats-vote`), anti-fraude, journal d'audit.
3. Accueil (2 versions, 6 phases), Concept, Édition, Contact, pages légales.
4. Espace jury (`Jury-*`).
5. Back-office : tableau de bord, éditions (liste, assistant de lancement, clôture), votes, résultats, puis le reste.
6. Partenaire, Palmarès, Archives, Actualités.
