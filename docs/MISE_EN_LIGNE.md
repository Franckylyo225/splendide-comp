# Mise en ligne — Splendide Compétition

Suite ordonnée, à dérouler telle quelle. Chaque étape se vérifie avant la
suivante : une bascule à moitié faite est pire qu'une bascule pas commencée.

Cible : **Supabase** pour la base et les fichiers, **Vercel** pour le site.
Échéances : site en ligne le **13 janvier 2027**, ouverture des votes le **20**.

---

## 0. Ce qu'il faut avoir sous la main

| Élément | Où le prendre | Qui |
| --- | --- | --- |
| Projet Supabase, région Europe (Paris ou Francfort) | supabase.com | ENTREPRISE GOULI-CO |
| Mot de passe de la base | noté à la création, non réaffiché ensuite | ENTREPRISE GOULI-CO |
| Les deux chaînes du *pool* | Supabase → Project Settings → Database → Connection pooling | ENTREPRISE GOULI-CO |
| `SUPABASE_URL` et la clé `service_role` | Project Settings → API | ENTREPRISE GOULI-CO |
| Le domaine | registraire | ENTREPRISE GOULI-CO |

### Les trois adresses de la base, à ne pas confondre

- **Pool en mode transaction**, port **6543** — c'est l'adresse **du site**.
  Elle supporte des centaines de connexions courtes, mais interdit les requêtes
  préparées : `src/db/connexion.ts` pose `prepare: false` tout seul dès qu'il
  voit ce port.
- **Pool en mode session**, port **5432** sur le même hôte `…pooler…` — c'est
  l'adresse **des migrations**, qui ont besoin des requêtes préparées et de
  transactions longues.
- **Connexion directe** `db.<projet>.supabase.co` — **ne pas l'utiliser** :
  elle n'est joignable qu'en IPv6 sans l'option payante.

---

## 1. Préparer la base

```bash
# Dans .env.local, le temps de la bascule :
#   DATABASE_URL           = pool transaction (6543), utilisateur splendide_app
#   DATABASE_URL_MIGRATION = pool session   (5432), utilisateur postgres
#   DATABASE_URL_SOURCE    = postgres://localhost/splendide_dev

pnpm db:preparer-distant   # crée le rôle splendide_app et ses droits
pnpm db:migrate            # joue les 16 migrations
pnpm db:televerser         # copie les lignes depuis le poste local
pnpm verif-audit           # la chaîne du journal d'audit doit être intacte
```

Le rôle **doit** s'appeler `splendide_app` : la migration `0001` le nomme en
dur, et la politique RLS de `0015` ne vise que lui. Mot de passe d'au moins
16 caractères, refusé en dessous.

Trois choses se sont vérifiées à la bascule du 16 décembre, et valent d'être
sues avant de recommencer ailleurs :

- **Le nom d'utilisateur n'est pas le nom du rôle.** Le routeur de connexions
  de Supabase veut `splendide_app.<référence du projet>`. `preparer-distant`
  démêle les deux ; un autre outil, non.
- **`postgres` n'est pas superutilisateur.** Deux commandes qui passaient à la
  répétition ont été refusées : `ALTER DEFAULT PRIVILEGES FOR ROLE
  supabase_admin`, et le `--disable-triggers` de `pg_dump`, qui touche les
  déclencheurs système des clés étrangères. Les deux sont contournées.
- **PostgreSQL 17 côté Supabase, 16 en local.** Le sens de la copie le permet ;
  l'inverse, non.

**Contrôle avant de continuer** — ces quatre réponses, et rien d'autre :

```bash
psql "$DATABASE_URL" -c "select count(*) from candidates;"        # 20
psql "$DATABASE_URL" -c "select count(*) from partenaires;"       # 14
psql "$DATABASE_URL_MIGRATION" -c "set role anon; table candidates;"  # doit ÉCHOUER
DATABASE_URL_MIGRATION="<la base distante>" pnpm verif-audit      # la ligne « Base vérifiée » le confirme
```

Le troisième est le plus important : s'il répond des lignes, l'API REST
automatique de Supabase expose toute la base à qui a la clé publique.

Le quatrième se trompe facilement de base : `verif-audit` **préfère**
`DATABASE_URL_MIGRATION` à `DATABASE_URL`. Sur un poste qui porte les deux, on
croit vérifier la production et on vérifie son poste — c'est arrivé le
16 décembre, et seul le décompte des lignes l'a trahi. Le script annonce
désormais l'hôte qu'il lit : c'est cette ligne qu'il faut regarder.

## 2. Les compartiments de fichiers

Supabase → Storage → deux compartiments :

| Nom | Accès | Contenu |
| --- | --- | --- |
| `splendide-public` | **public** | photos de finalistes, logos de partenaires |
| `splendide-prive` | **privé** | pièces d'identité (brief §14.2) |

Le privé doit rester privé : il ne s'ouvre qu'avec la clé de service, qui ne
quitte jamais le serveur.

## 3. Les variables sur Vercel

```
APP_URL=https://<domaine>
DATABASE_URL=<pool transaction, 6543, splendide_app>
DATABASE_URL_MIGRATION=<pool session, 5432>   # pour les migrations depuis CI
SESSION_SECRET=<openssl rand -base64 32>
STORAGE=supabase
SUPABASE_URL=https://<projet>.supabase.co
SUPABASE_SERVICE_KEY=<clé service_role>
CACHE_TTL=60
```

Un secret de session **neuf**, jamais celui du poste de développement : `src/lib/env.ts`
refuse de démarrer en production s'il reconnaît une valeur de développement,
ou si `STORAGE` est resté sur `local` — le disque d'un hébergement sans état
est éphémère, une photo déposée depuis le back-office y disparaîtrait au
déploiement suivant, sans la moindre erreur.

Adaptateurs laissés sur leur valeur locale, faute d'implémentation (lot 9) :
`MAILER`, `RATE_LIMITER`, `ANALYTICS`. Le site tourne sans.

## 4. Déployer

La compilation interroge la base : les 20 fiches de vote sont pré-rendues.
`DATABASE_URL` doit donc être lisible **au moment du déploiement**, pas
seulement à l'exécution.

Sur Vercel, une variable est rattachée à des environnements : cochez
**Production** *et* **Preview** si les branches doivent compiler elles aussi.
Oubliée, elle donnait jusqu'au 16/12 un `ECONNREFUSED 127.0.0.1:5432` en pleine
génération de page ; le site refuse désormais de compiler en la nommant.

```bash
pnpm verif        # 150 tests, typage, lint, règle des adaptateurs
pnpm build        # doit finir sans aucune erreur
```

Puis le déploiement Vercel, le domaine, et son certificat.

## 5. Avant d'ouvrir les votes, le 20 janvier

- [ ] **Second facteur du back-office** : `pnpm db:seed --securise`, puis
      vérifier qu'une connexion le réclame.
- [ ] **Captcha** : `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`, `CAPTCHA=turnstile`,
      et le widget posé dans la fiche de vote. Sans lui, le vote tient déjà —
      un appareil reconnu est exigé — mais c'est la dernière barrière prévue.
- [ ] **Réseaux sociaux** : le pied de page porte encore `facebook.com` et
      `youtube.com`, les pages d'accueil des plateformes.
- [ ] **Fenêtre de vote** réglée dans `/admin/competition/2026/configuration`,
      heure d'Abidjan.
- [ ] **Un vote d'essai** sur la production, puis son invalidation depuis
      l'onglet Votes.

## 6. Si quelque chose tourne mal

| Symptôme | Cause la plus probable |
| --- | --- |
| Le site affiche des pages vides, sans erreur | RLS sans politique : le rôle n'est pas `splendide_app` |
| « prepared statement already exists » | le site tape sur le port 5432 au lieu de 6543 |
| La connexion expire sans réponse | la connexion directe, joignable en IPv6 seulement |
| Un logo déposé disparaît | `STORAGE` resté sur `local` |
| Les chiffres ne bougent pas après un changement | le cache, 60 s par défaut |

**Retour en arrière** : le poste de développement garde la base intacte, et
`pnpm db:televerser` se rejoue. Aucune étape de cette liste n'efface quoi que
ce soit côté local.
