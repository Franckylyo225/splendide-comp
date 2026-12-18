# Splendide Compétition

Site de la compétition commerciale féminine portée par **ENTREPRISE GOULI-CO** (Côte d'Ivoire). Multi-éditions, avec un parcours de vote public vérifié par code à usage unique, un espace jury privé et un back-office en français.

**Échéance de référence : ouverture des votes le 20 janvier 2027**, mise en ligne le 13 janvier. Voir `docs/PLAN_DEV.md`.

## Démarrer

Prérequis : Node ≥ 20, pnpm, PostgreSQL 16 en service local.

```bash
pnpm install
cp .env.example .env.local        # puis régénérer les deux secrets
createdb splendide_dev
pnpm dev
```

Le site tourne alors **sans aucun compte externe** : les codes de vote s'affichent dans le terminal, la limitation de débit est en mémoire, les fichiers vont dans `.dev/`. La bascule vers les services réels se fait par variables d'environnement (`docs/ARCHITECTURE.md` §1).

- `http://localhost:3000` — accueil (provisoire jusqu'au lot 3)
- `http://localhost:3000/socle` — page vivante du design system : couleurs, contrastes mesurés, échelle typographique, formats

## Documentation

| Fichier | Contenu |
| --- | --- |
| `CLAUDE.md` | Règles du dépôt et commandes |
| `docs/DESIGN_BRIEF.md` | Brief détaillé : métier, vote, jury, back-office, conformité |
| `docs/ARCHITECTURE.md` | Stack, adaptateurs, chemin d'écriture du vote, budget mesuré |
| `docs/PLAN_DEV.md` | Lots, calendrier, jalons datés |
| `docs/data-model.md` | Modèle PostgreSQL |
| `docs/sitemap.mmd` | Arborescence |
| `design/` | Dossier du designer, en lecture seule : 45 captures, HTML rendu, tokens, polices, logos |

## Pile technique

Next.js 15.5 (App Router) · TypeScript strict · Tailwind 3 sur les tokens du design · PostgreSQL 16 avec Drizzle et migrations SQL · Vitest et Playwright · hébergement visé : Vercel et Neon.
