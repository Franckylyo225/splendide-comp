# Architecture technique — Splendide Compétition

Compagnon de `DESIGN_BRIEF.md` (§12) et de `data-model.md`. Décrit l'architecture retenue pour un développement **100 % local d'abord**, conçue pour être mise en ligne plus tard sans réécriture.

État de la machine de développement (vérifié le 7 novembre 2026) : Node 26, pnpm 10, PostgreSQL 16 en service Homebrew, psql disponible, **Docker absent**, Supabase CLI présent mais inutilisable sans Docker.

---

## 1. Principe fondateur : tout ce qui est externe passe par un adaptateur

C'est la décision qui rend le développement local possible et la mise en ligne indolore. Le code métier ne connaît jamais WhatsApp, Upstash, Cloudflare ou S3 : il connaît des interfaces. On choisit l'implémentation par variable d'environnement.

| Port (interface) | Local (aucun compte) | Production |
| --- | --- | --- |
| `OtpSender` | `ConsoleOtpSender` : écrit le code dans le terminal et dans `.dev/otp.log`, et l'affiche dans un bandeau de dev | `WhatsAppCloudOtpSender` + `SmsOtpSender` (repli) |
| `RateLimiter` | `MemoryRateLimiter` (Map + fenêtre glissante) | `UpstashRateLimiter` (REST, pas de démon) |
| `CounterStore` | `PgCounterStore` (table `compteurs_votes`) | `RedisCounterStore` avec consolidation en base |
| `CaptchaVerifier` | `AlwaysPassCaptcha` | `TurnstileVerifier` |
| `FileStorage` | `LocalFileStorage` → `.dev/storage/` (public) et `.dev/private/` (pièces d'identité) | **Supabase Storage** (depuis le 16/12/2026, à la place de Cloudflare R2 : un seul fournisseur pour la base et les fichiers) — `splendide-public` en lecture libre, `splendide-prive` pour les pièces d'identité |
| `Mailer` | `ConsoleMailer` (écrit le mail en `.dev/mail/*.html`) | Resend |
| `Analytics` | `NoopAnalytics` | Plausible |
| `Clock` | injectable (indispensable pour tester « 1 vote par jour ») | horloge système |

Règle : **aucun `fetch` vers un service tiers en dehors de `src/lib/adapters/`**. Un test d'architecture (grep en CI) le vérifie.

---

## 2. Choix de stack et justifications

| Brique | Choix | Pourquoi celui-là ici |
| --- | --- | --- |
| Cadre | **Next.js 15, App Router, TypeScript strict** | Pages publiques statiques + routes serveur pour le vote dans un seul projet ; génération des images Open Graph intégrée (`ImageResponse`) |
| Styles | **Tailwind CSS 3 + `tokens.css`** | Le dossier design fournit `tailwind.preset.js` (v3) qui pointe vers les variables CSS : on prend tel quel. Tailwind v4 casserait le preset. |
| Base | **PostgreSQL 16 local** (service Homebrew déjà actif), base `splendide_dev` | Même moteur qu'en production (**Supabase** depuis le 15/12/2026, Neon auparavant) ; pas de Docker nécessaire |
| Accès base | **Drizzle ORM + migrations SQL** (décision C) | Le modèle a besoin d'un **index unique partiel**, de **déclencheurs**, d'une **fonction d'audit chaînée** et de **révocations de droits** : Drizzle laisse écrire ce SQL, Prisma le combat |
| Validation | **Zod** aux frontières (formulaires, routes, variables d'environnement) | Une seule source de vérité pour les schémas et les messages d'erreur français |
| Sessions | **cookies signés et chiffrés (`jose`)**, pas de bibliothèque d'auth | Trois univers d'authentification distincts et simples (§5) ; aucun fournisseur externe |
| Mots de passe / TOTP | `@node-rs/argon2` + `otpauth` | Back-office à deux facteurs |
| Tests | **Vitest** (domaine), **Playwright** (parcours), **Lighthouse CI** (budget de performance) | Le vote et le calcul des résultats doivent être testés, pas vérifiés à l'œil |
| Icônes | `lucide-react`, importées une par une | Évite d'embarquer le jeu complet dans le lot de la fiche candidate |
| Polices | fichiers WOFF2 de `design/assets/fonts` servis en local via `next/font/local` | Pas de requête Google Fonts, préchargement maîtrisé |

Rien d'autre. Pas de bibliothèque de composants, pas de gestionnaire d'état global, pas de bibliothèque d'animation : le budget de la fiche candidate (≤ 100 Ko de JS) ne le permet pas.

---

## 3. Arborescence du dépôt

```
splendide-competition/
├── design/                        ← le dossier de design copié (lecture seule)
│   ├── CLAUDE.md  docs/  tokens/  screens/  source-dc/  assets/
├── docs/                          ← DESIGN_BRIEF.md, data-model.md, sitemap.mmd, ARCHITECTURE.md, PLAN_DEV.md
├── CLAUDE.md                      ← pointe vers design/CLAUDE.md et docs/
├── drizzle/                       ← migrations SQL numérotées + snapshots
├── public/                        ← favicons, logos optimisés, fichiers statiques
├── scripts/                       ← db:reset, seed, verif-audit, budget-perf
├── .dev/                          ← artefacts locaux (otp.log, mail/, storage/) — ignoré par git
└── src/
    ├── app/
    │   ├── (public)/              ← layout clair : accueil, concept, édition, palmarès…
    │   │   ├── page.tsx                      /
    │   │   ├── le-concept/
    │   │   ├── edition/[annee]/              + /finalistes
    │   │   ├── palmares/[[...annee]]/
    │   │   ├── candidater/  devenir-partenaire/  actualites/  presse/
    │   │   ├── archives/  contact/
    │   │   └── (legal)/reglement-des-votes/ …
    │   ├── vote/[slug]/           ← fiche candidate : page statique + îlot client
    │   │   ├── page.tsx
    │   │   └── opengraph-image.tsx           aperçu WhatsApp généré
    │   ├── jury/                  ← layout jury (noindex)
    │   ├── admin/                 ← layout back-office (noindex, 2FA)
    │   └── api/
    │       ├── vote/otp/route.ts  vote/confirm/route.ts  vote/etat/route.ts
    │       ├── jury/…  admin/…
    │       └── partage/route.ts   (compteur de partages)
    ├── modules/                   ← le métier, sans React
    │   ├── edition/               config de l'édition courante, phases, cache balisé
    │   ├── candidates/            participations publiables, consentements
    │   ├── vote/                  ⭐ règles, OTP, idempotence, anti-fraude
    │   ├── jury/                  notation, brouillon, verrouillage
    │   ├── results/               normalisation, pondération, gel
    │   ├── audit/                 journal chaîné
    │   └── content/ partners/ requests/
    ├── db/                        schema.ts (Drizzle), client.ts, seed/
    ├── lib/
    │   ├── adapters/              ⭐ seul endroit qui parle à l'extérieur
    │   ├── auth/                  sessions votant / juré / admin
    │   ├── env.ts                 Zod, échec au démarrage si incomplet
    │   └── format/                dates Abidjan, montants FCFA, téléphone E.164
    └── ui/
        ├── primitives/            Button, Badge, Chip, FormField, Switch, Modal, ConfirmDialog, Stepper, DataTable
        ├── components/            Header, Footer, CandidateCard, VoteButton, VoteFlow, OtpInput, Countdown,
        │                          ShareRow, VideoFacade, PhaseHero, StepTimeline, StatCard, PrizeCard,
        │                          WeightBar, WinnerCard, EligibilityWizard, …
        └── admin/                 AdminNav et composants du back-office
```

Règle de dépendance : `app → modules → db/lib`. `ui` ne connaît pas `db`. `modules` n'importe jamais React.

---

## 4. Stratégie de rendu (et pourquoi la fiche candidate est un cas à part)

| Type de page | Rendu | Invalidation |
| --- | --- | --- |
| Accueil, concept, édition, finalistes, palmarès, archives, actualités, légales | **Statique + ISR 60 s**, balisées (`revalidateTag`) | Toute écriture du back-office invalide ses balises : `edition`, `finalistes`, `resultats`, `contenus`, `partenaires` |
| **Fiche candidate `/vote/[slug]`** | **Statique**, aucune donnée de session dans le HTML | balise `candidate:{slug}` |
| Image Open Graph | générée et mise en cache, nom de fichier avec empreinte | changement d'empreinte quand la photo change |
| Routes de vote | dynamiques, `POST` seulement | — |
| Jury, back-office | dynamiques, `no-store` | — |

**Le point d'architecture le plus important** : la fiche candidate doit rester en cache CDN pour encaisser le pic. Son HTML ne peut donc pas contenir « tu as déjà voté ». Donc :

1. Le serveur rend la page avec le bouton **Voter** à l'état par défaut (optimiste).
2. Un îlot client minuscule appelle `GET /api/vote/etat?p={participation}` après hydratation et corrige l'état (déjà voté, session vérifiée, votes clos, candidate retirée).
3. Le bouton reste cliquable pendant ce court instant : si la règle est violée, le serveur refuse proprement avec le message de `M-Etats-vote`. **La règle est toujours arbitrée côté serveur, jamais par l'affichage.**

Le compte à rebours bascule en « Votes clos » côté client à l'échéance, sans attendre une action humaine (brief §5.1), et le serveur refuse les votes hors fenêtre de toute façon.

---

## 5. Authentification : trois univers séparés

| Univers | Mécanisme | Durée | Cookie |
| --- | --- | --- | --- |
| **Votant** | OTP WhatsApp/SMS → cookie signé contenant `votant_id` | **30 jours** (`regles_de_vote.duree_session_jours`) | `sp_votant`, HttpOnly, Secure, SameSite=Lax |
| **Juré** | lien magique à usage unique (jeton haché en base, 30 min) → session | **2 h d'inactivité** | `sp_jury` |
| **Admin** | e-mail + mot de passe (argon2) + **TOTP** | 8 h, renouvelée | `sp_admin` |

Trois cookies distincts, trois middlewares distincts, aucun partage de session. `middleware.ts` protège `/admin` et `/jury` et pose les en-têtes de sécurité (CSP, HSTS, Referrer-Policy).
Cloisonnement du jury : filtré dans `modules/jury`, première et vraie ligne de défense, testé par Playwright. La politique de sécurité au niveau des lignes est désormais posée par la migration `0015`, en défense supplémentaire et non en remplacement. En local, le filtrage applicatif est testé par Playwright (un juré ne doit jamais obtenir les notes d'un autre, même en forgeant une URL).

---

## 6. Le chemin d'écriture du vote (le cœur)

```
POST /api/vote/otp
  1. Zod : numéro, participation, jeton de captcha
  2. Normalisation E.164 → indicatif dans regles_de_vote.indicatifs_autorises ? sinon 403 (aucun coût)
  3. Phase = votes_ouverts et maintenant ∈ [ouverture, fermeture] ? sinon 409
  4. Participation publiée, statut finaliste, consentement nom+photo ? sinon 404
  5. Déjà voté aujourd'hui dans cette catégorie ? → 409 avant tout envoi payant
  6. RateLimiter : par IP/heure, par numéro/heure, par candidate, global
  7. CaptchaVerifier
  8. insert otp_demandes (code haché, expire_le, canal) → c'est le JETON D'INTENTION
  9. OtpSender.send() ; échec WhatsApp → repli SMS ; les deux échouent → 503 + message
 10. audit.append('otp.demande')

POST /api/vote/confirm
  1. Zod : id de la demande + code
  2. Transaction :
     a. SELECT ... FOR UPDATE sur otp_demandes : non expirée, non consommée, tentatives < max
     b. code invalide → tentatives++ , COMMIT, 400 (message exact de M-Etats-vote)
     c. upsert votants (telephone_hash) ; bloqué → 403
     d. INSERT votes ... ; violation de l'index unique partiel → 409 « déjà voté » (pas une 500)
     e. UPDATE otp_demandes SET valide_le = now()   ← consommation unique : idempotence
     f. audit_append('vote.cree')  (fonction SQL, verrou consultatif, chaîne de hachage)
     g. CounterStore.increment(participation)
  3. Pose du cookie de session votant (30 j)
  4. 200 { prenom, autreCategorieDisponible, prochainVote }
```

Deux garde-fous non négociables, tous deux **dans la base** :

```sql
-- une voix par numéro, par catégorie, par jour
CREATE UNIQUE INDEX votes_unicite
  ON votes (edition_id, votant_id, categorie_id, jour_vote)
  WHERE etat = 'valide';

-- journal en ajout seul
REVOKE UPDATE, DELETE ON journal_audit FROM splendide_app;
```

La fonction `audit_append()` prend un verrou consultatif de transaction, lit le dernier `hash`, calcule `sha256(contenu || hash_precedent)` et insère. Elle est la seule voie d'écriture du journal. `scripts/verif-audit.ts` reparcourt la chaîne et signale la première rupture.

Si une session votant valide existe déjà, le client appelle directement `POST /api/vote/confirm` en mode `session` : aucun OTP, aucune dépense. C'est le parcours de la majorité des votes à partir du deuxième jour (brief §12.6).

---

## 7. Configuration pilotée par la base

Rien de ce qui varie d'une édition à l'autre n'est écrit dans le code.

```ts
// modules/edition/current.ts
export const getEditionCourante = unstable_cache(
  async () => { /* edition + zones + categories + phases + prix + regles_de_vote + poids */ },
  ['edition-courante'],
  { tags: ['edition'], revalidate: 60 }
);
```

Les textes de bandeau par phase (l'objet `H` de `source-dc/Main.dc.html`) deviennent des lignes `contenus` de type `texte_phase`, créées avec l'édition et modifiables en back-office. Le code ne contient qu'un repli neutre si le texte manque.
Conséquence : changer la pondération, ouvrir les votes, désactiver la demi-finale ou basculer sur l'édition 2027 ne demande **aucun déploiement**.

---

## 8. Calcul des résultats

Fonction pure, testée en isolation (`modules/results/score.ts`) :

```
public_i = votes_valides_i / max(votes_valides de la catégorie)
jury_i   = Σ(note × coef) / Σ(note_max × coef)
ca_i     = ca_i / max(ca de la catégorie)
score_i  = Wp·public_i + Wj·jury_i + Wc·ca_i
```

Division par zéro → composante à 0 et avertissement dans l'écran de contrôle. Égalités départagées jury → CA → premier vote reçu. Le calcul **écrit dans `resultats` et fige tout** (votes comptés, note moyenne, CA retenu, racine d'audit) ; la page publique lit cette table, jamais un calcul en direct. Un recalcul crée une nouvelle version et laisse une trace.

---

## 9. Performance : le budget est une règle de code

**Mesure de référence, 8 novembre 2026** : sur Next 15.5.29 + React 19.1, une page sans aucun code applicatif transfère déjà **102 Ko de JavaScript gzip** (socle du cadre) et 3,6 Ko de CSS. Le plafond de 100 Ko de JS écrit dans les premières versions du brief est donc inatteignable ; le budget a été recalé (brief §12.3) et la garantie déplacée sur ce qui compte : **le parcours de vote fonctionne sans JavaScript**.

Cibles de la fiche candidate : **≤ 125 Ko de JS gzip**, ≤ 20 Ko de CSS, ≤ 265 Ko au total à la première visite, **LCP ≤ 2,5 s en 3G**, et un vote possible script désactivé.

- **Le bouton Voter est un lien vers `/vote/[slug]/numero`**, une page de saisie classique avec `<form>` et action serveur. Quand le script est chargé, le même bouton ouvre la modale et la page de repli n'est jamais atteinte. Conséquence : le socle de 102 Ko n'est pas sur le chemin critique de l'action, seulement sur celui du confort.

- Composants serveur par défaut ; `"use client"` réservé à `VoteFlow`, `VoteButton`, `Countdown`, `ShareRow`, `VideoFacade`, `FilterChips`.
- `next/font/local` sur les WOFF2 fournis, `display: swap`, préchargement d'**Anton seul** sur la fiche.
- `next/image` en AVIF/WebP, `srcset` 360/720/1080, `width`/`height` déclarés, `fetchpriority="high"` sur la photo du bandeau, chargement différé partout ailleurs.
- Vidéo : vignette locale + iframe YouTube injectée **au clic** (`VideoFacade`). Aucun script tiers sur cette page.
- `scripts/budget-perf.ts` mesure les octets **gzip** réellement transférés par route après `next build` et **échoue** au-delà du budget. Lighthouse CI en complément pour le LCP terrain.

---

## 10. Ce qui reste simulé jusqu'à la mise en ligne

| Reporté | Comment on travaille en attendant | Déclencheur |
| --- | --- | --- |
| Envoi réel WhatsApp / SMS | `ConsoleOtpSender` + bandeau de dev affichant le code | Compte WhatsApp Business validé + devis |
| Turnstile | `AlwaysPassCaptcha` | Compte Cloudflare |
| Redis / Upstash | limiteur et compteurs en mémoire et en base | Projet Upstash |
| CDN, domaine, aperçus WhatsApp réels | aperçus vérifiés avec le validateur local puis sur un domaine de test | Domaine arbitré (V13) |
| Photos et vidéos réelles | emplacements hachurés comme dans les maquettes, dimensions réelles respectées | Contenus d'ENTREPRISE GOULI-CO (brief §11.1) |
| Formalité ARTCI, textes juridiques | gabarits avec le projet de règlement §6.8 | Juriste |
| Test de charge | scénario k6 écrit mais joué sur l'environnement en ligne | Préproduction |

---

### Servir les fichiers du stockage local

L'adaptateur `LocalFileStorage` écrit dans `.dev/storage` (public) et `.dev/private` (pièces d'identité), et renvoie pour le premier une URL `/dev-media/<chemin>`. La route `src/app/dev-media/[...chemin]/route.ts` est ce qui rend cette URL vraie : elle relit par le port, ne sert qu'une liste blanche d'extensions, pose `nosniff` et un cache immuable, et répond 404 dès que le stockage n'est plus local. Rien ne lit `.dev/private`.

## 10 bis. Pièges rencontrés, et leur parade

| Piège | Ce qui se passe | Parade retenue |
| --- | --- | --- |
| `unstable_cache` sérialise en JSON | Une `Date` ressort en chaîne, et `Intl.DateTimeFormat` lève une erreur en production alors que tout va bien au premier rendu | Les fonctions mises en cache exposent des **chaînes ISO**, jamais des `Date`. `contexteEdition()` et `contexteParticipation()` réhydratent à la frontière du domaine. |
| Drizzle enveloppe les erreurs PostgreSQL | `e.message` vaut « Failed query: … » : le nom de la contrainte violée et l'exception du déclencheur sont dans `e.cause` | `detailSql()` parcourt la chaîne des causes. Sans elle, une violation de `votes_unicite` deviendrait une erreur 500 au lieu d'un « tu as déjà voté ». |
| Un limiteur qui confond « cette demande passe » et « il reste du budget » | La dernière demande autorisée est refusée : une votante sur cinq bloquée à tort | `consommer()` renvoie le verdict de la demande en cours, `consulter()` celui du budget restant. Couvert par un test. |
| Le page `/edition/[annee]/finalistes` lit `searchParams` | La page devient dynamique : elle est rendue à chaque requête, y compris pendant le pic | Accepté en l'état : les requêtes sous-jacentes sont en cache 60 s, donc le coût est un rendu, pas un accès base. À réexaminer au lot 7, avec mesure. Les filtres restent de vrais liens, donc utilisables sans JavaScript et partageables. |

## 11. Risques techniques propres à cette architecture

| Risque | Parade |
| --- | --- |
| L'état « déjà voté » calculé côté client crée une incohérence visible | Le serveur arbitre toujours ; message explicite au refus ; l'îlot corrige en < 300 ms |
| Le budget JS explose en ajoutant des composants client | Mesure automatique à chaque build, échec bloquant |
| La chaîne d'audit se sérialise mal sous charge | Verrou consultatif dans une fonction SQL unique ; mesurée au test de charge ; en cas de contention, journalisation du vote en file et chaînage par lot |
| Les maquettes 1440 px se dégradent mal à 360 px | Chaque écran est recetté à 360 px avant d'être considéré comme fini |
| Dérive entre maquettes et code | `design/` en lecture seule, ordre de priorité du `design/CLAUDE.md`, revue visuelle écran par écran contre la capture PNG |
