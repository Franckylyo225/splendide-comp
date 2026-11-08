# Splendide Compétition — dossier de design pour le développement

Version du 7 novembre 2026. 35 écrans (45 captures avec les variantes d’état), exportés depuis le canevas de design.

## Contenu

```
CLAUDE.md                 Instructions pour Claude Code (à lire en premier)
docs/
  SCREENS.md              Inventaire : écran → route, états, données, interactions
  COMPONENTS.md           Composants, props, états
  (DESIGN_BRIEF.md, data-model.md et sitemap.mmd sont à la racine du dépôt, dans docs/)
tokens/
  tokens.css              Variables CSS (couleurs, typo, espacements, rayons, ombres)
  tokens.json             Les mêmes valeurs en JSON
  tailwind.preset.js      Preset Tailwind qui pointe vers les variables
screens/
  png/                    Captures pleine page (1 px = 1 px CSS)
  png-slices/             Les captures hautes découpées en tranches lisibles
  html/                   HTML statique rendu de chaque écran (s'ouvre dans un navigateur, liens entre écrans actifs)
  manifest.json           Liste des écrans, largeur, page, variante
source-dc/                Sources des maquettes, avec la logique d'état et les données de démo
assets/
  logos/                  Splendide (complet, mot seul) et Gouli & Co, versions sombre et blanche, PNG détourés
  fonts/                  Anton et Inter (latin + latin-ext, licence OFL) + fonts.css
```

## Démarrer avec Claude Code

1. Copie ce dossier à la racine du dépôt sous le nom `design/`.
2. Ajoute dans le `CLAUDE.md` du dépôt la ligne : `Le design du site est dans design/ : lire design/CLAUDE.md avant toute tâche d'interface.`
3. Premier prompt conseillé :

> Lis design/CLAUDE.md, design/docs/DESIGN_BRIEF.md et design/docs/data-model.md. Initialise un projet Next.js (App Router, TypeScript) avec les tokens de design/tokens, les polices de design/assets/fonts, puis crée les composants Header et Footer à partir de design/docs/COMPONENTS.md et des captures design/screens/png/Header.png et Footer.png.

4. Ensuite, écran par écran, dans l'ordre de `CLAUDE.md` : « Construis la page /vote/[slug] d'après design/docs/SCREENS.md (Fiche-candidate) et les captures Fiche-candidate*.png et M-Fiche.png. »

## À savoir

- Les textes entre crochets (`[date]`, `[Nom]`, `[Montant]`, `[x]`) sont des données ou des contenus à fournir par Gouli & Co (brief §11.1).
- Les cadres hachurés marquent l'emplacement des photos. Aucune photo réelle n'a encore été fournie.
- Les logos ont été détourés à partir des PNG transmis : à remplacer par les fichiers vectoriels officiels dès réception.
- Rose `#E6007E` et bleu nuit `#0B1A22` sont des hypothèses du brief (H1), à confirmer sur la charte.
- Les chiffres du back-office sont fictifs.
- Les points `[À VALIDER]` du brief (§16.3) restent ouverts, notamment la pondération 50/30/20, les 10 finalistes par catégorie et le calendrier 2026.
