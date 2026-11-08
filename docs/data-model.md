# Modèle de données — Splendide Compétition

Annexe du `DESIGN_BRIEF.md`. Cible : PostgreSQL. Convention : noms de tables au pluriel en minuscules, clés `uuid`, horodatages `timestamptz` en UTC (affichage au fuseau d'Abidjan), suppression logique par `archive_le` plutôt que suppression réelle sur les entités métier.

## 1. Principe directeur

Trois idées structurent le modèle :

1. **La candidate est durable, sa participation est annuelle.** Une femme peut concourir en 2026 puis en 2027 ; son profil ne change pas, son statut, sa zone et sa catégorie changent. Tout ce qui est annuel vit dans `participations`.
2. **Tout ce qui varie d'une édition à l'autre est une ligne, pas une constante.** Zones, catégories, phases, prix, critères du jury, règles de vote et pondérations sont des données de l'édition. Changer une règle ne demande aucun déploiement.
3. **Les faits sensibles sont en ajout seul.** Un vote n'est jamais supprimé mais invalidé ; une note validée n'est plus modifiable ; le journal d'audit est chaîné par hachage.

## 2. Vue d'ensemble

```
editions ──┬── zones
           ├── categories
           ├── phases
           ├── prix ─────────────── resultats ── participations
           ├── criteres_jury ────── notes ────── participations
           ├── regles_de_vote (1-1)
           ├── partenaires_edition ── partenaires
           └── jures ─────────────── notes

candidates ── participations ──┬── votes ── votants
                               ├── notes
                               └── consentements

journal_audit  (ajout seul, chaîné)
demandes       (partenariat, préinscription)
contenus       (pages, actualites, galeries, medias)
utilisateurs   (back-office)
```

## 3. Entités

### 3.1 `editions`

| Champ | Type | Contraintes | Notes |
| --- | --- | --- | --- |
| `id` | uuid | PK | |
| `annee` | int | unique, non nul | 2025, 2026… |
| `libelle` | text | non nul | « Édition 2026 » |
| `slug` | text | unique | `2026` |
| `region_honneur` | text | | « Le Ghô » en 2026 |
| `lieu_ceremonie` | text | | |
| `date_ceremonie` | date | | nullable tant qu'inconnue |
| `phase_courante` | enum | non nul | `hors_saison`, `inscriptions_ouvertes`, `competition_en_cours`, `votes_ouverts`, `votes_clos`, `resultats` |
| `bandeau_secondaire` | jsonb | | phase concurrente éventuelle (V23) |
| `nb_finalistes_par_categorie` | int | | 10 par défaut `[À VALIDER V2]` |
| `poids_public` | numeric(4,3) | 0–1 | 0,300 recommandé |
| `poids_jury` | numeric(4,3) | 0–1 | 0,500 recommandé |
| `poids_ca` | numeric(4,3) | 0–1 | 0,200 recommandé |
| `est_publiee` | bool | défaut faux | contrôle la visibilité publique |
| `resultats_publies_le` | timestamptz | | |
| `cree_le` / `maj_le` | timestamptz | | |

Contrainte : `poids_public + poids_jury + poids_ca = 1` (CHECK). Une seule édition peut être `est_courante` : vue calculée sur `phase_courante <> 'hors_saison'` ou drapeau explicite unique partiel.

### 3.2 `zones`

`id` · `edition_id` (FK) · `nom` (« Abidjan », « Communes périphériques », « Le Ghô ») · `slug` · `ordre` · `nb_qualifiees` (40 par zone en 2026) · `nb_prospection` (20 pour les diplômées).
Index unique `(edition_id, slug)`.

### 3.3 `categories`

`id` · `edition_id` (FK) · `code` (`autodidacte`, `diplomee`) · `nom` · `description_simple` (texte très simple pour la page Candidater) · `niveau_etudes_min` · `ordre`.
Index unique `(edition_id, code)`. Le vote et le classement s'appliquent **par catégorie** : cette table est donc la clé de partition de tout le système de vote.

### 3.4 `phases`

`id` · `edition_id` (FK) · `code` (`inscription`, `journees_splendide`, `qualification`, `prospection`, `demi_finale`, `finale_digitale`, `ceremonie`) · `nom` · `description` · `date_debut` (nullable) · `date_fin` (nullable) · `duree_affichee` (texte libre, ex. « 2 mois » ou « À confirmer ») · `categories_concernees` (array) · `est_active` (bool — permet de masquer la demi-finale, V8) · `ordre`.

### 3.5 `prix`

`id` · `edition_id` (FK) · `nom` (« Meilleure Splendide Diplômée ») · `montant_fcfa` (int, nullable) · `categorie_id` (FK, nullable si toutes catégories) · `mode_attribution` (enum : `score_global`, `vote_public_seul`, `jury_seul`, `decision_organisateur`) · `nb_laureates` (défaut 1) · `description` · `ordre`.
Le « Coup de cœur du digital » est un `prix` en `vote_public_seul` sans `categorie_id`.

### 3.6 `regles_de_vote` (1 pour 1 avec `editions`)

| Champ | Type | Valeur recommandée |
| --- | --- | --- |
| `edition_id` | uuid | PK, FK |
| `ouverture` / `fermeture` | timestamptz | fenêtre de vote |
| `votes_par_periode` | int | 1 |
| `periode` | enum | `jour` |
| `portee` | enum | `par_categorie` |
| `indicatifs_autorises` | text[] | `{225, 33, 1, 39, 34, 32, 49, 44, 212, 226, 223, 221, 233}` |
| `exige_otp` | bool | vrai |
| `canal_otp_primaire` | enum | `whatsapp` |
| `canal_otp_repli` | enum | `sms` |
| `duree_session_jours` | int | 30 |
| `affichage_compteurs` | enum | `masques`, `visibles`, `masques_derniere_journee` → `masques` |
| `plafond_votes_par_ip_jour` | int | `[À VALIDER V18]` |
| `plafond_otp_par_ip_heure` | int | 5 |
| `validite_code_secondes` | int | 300 |
| `tentatives_code_max` | int | 3 |
| `reglement_version` | text | « v1 du [date] » |
| `reglement_url` | text | |

### 3.7 `candidates` (profil durable)

`id` · `prenom` · `nom` · `slug` (unique, sert l'URL `/vote/prenom-nom`) · `date_naissance` (contrôle de l'âge 20–40) · `telephone` (chiffré) · `email` · `ville` · `activite` · `photo_url` · `bio_courte` · `reseaux` (jsonb) · `piece_identite_ref` (référence dans le stockage **privé**, jamais exposée) · `piece_identite_supprimee_le` · `cree_le` · `archive_le`.
Aucune donnée de compétition ici : elles vivent dans `participations`.

### 3.8 `participations`

| Champ | Type | Notes |
| --- | --- | --- |
| `id` | uuid | PK |
| `edition_id` / `candidate_id` | uuid | FK, **unique ensemble** |
| `zone_id` / `categorie_id` | uuid | FK |
| `statut` | enum | `inscrite`, `retenue`, `qualifiee`, `demi_finaliste`, `finaliste`, `laureate`, `retiree` |
| `niveau_etudes` | text | affiché seulement si consentement |
| `presentation` | text | 4 à 6 lignes, écrites par la candidate |
| `video_fournisseur` | enum | `youtube` (défaut), `autre` |
| `video_ref` | text | identifiant YouTube |
| `video_vignette_url` | text | vignette locale optimisée pour la façade |
| `photo_url` | text | portrait 4:5 de l'édition |
| `ca_competition_fcfa` | bigint | saisi par l'administration, utilisé au classement |
| `publiee_le` | timestamptz | contrôle l'exposition publique de la fiche |
| `ordre_affichage` | int | |

Index : `(edition_id, statut)`, `(edition_id, categorie_id)`, `(edition_id, zone_id)`, unique `(edition_id, candidate_id)`.
La fiche publique n'est servie que si `publiee_le` est renseigné, `statut` ∈ {`finaliste`, `laureate`} et le consentement nom + photo est donné.

### 3.9 `consentements`

`id` · `participation_id` (FK) · `type` (enum : `nom_photo`, `video`, `niveau_etudes`, `chiffre_affaires`, `communication_future`) · `accorde` (bool) · `date` · `preuve_ref` (scan du document signé, stockage privé) · `saisi_par` (FK utilisateurs).
Index unique `(participation_id, type)`. **Chaque affichage public conditionné consulte cette table**, jamais une valeur par défaut optimiste.

### 3.10 `votants`

`id` · `telephone_hash` (text, unique — HMAC-SHA-256 du numéro E.164 avec sel serveur) · `telephone_4` (4 derniers chiffres, pour le support) · `indicatif_pays` (text) · `premiere_verif_le` · `derniere_verif_le` · `nb_votes_total` · `est_bloque` (bool) · `motif_blocage`.
Le numéro en clair n'est **jamais** stocké. Deux personnes différentes ne peuvent pas collisionner ; le sel est unique au site et conservé hors base.

### 3.11 `otp_demandes`

`id` · `telephone_hash` · `participation_id` · `categorie_id` · `code_hash` · `canal` (`whatsapp`/`sms`) · `envoye_le` · `expire_le` · `tentatives` · `valide_le` · `ip_tronquee` · `empreinte_appareil` · `cout_unitaire` (pour le suivi de facture) · `fournisseur_ref`.
Sert aussi de **jeton d'intention** (§6.5 du DDB) : sa consommation unique garantit l'idempotence. Purge à 30 jours.

### 3.12 `votes`

| Champ | Type | Notes |
| --- | --- | --- |
| `id` | uuid | PK |
| `edition_id` | uuid | FK (dénormalisé pour l'index d'unicité) |
| `participation_id` | uuid | FK |
| `categorie_id` | uuid | FK (dénormalisé) |
| `votant_id` | uuid | FK |
| `jour_vote` | date | dénormalisé, fuseau Abidjan |
| `cree_le` | timestamptz | |
| `canal_source` | text | `wa`, `fb`, `bio`, `tv`, `direct` |
| `source_candidate_id` | uuid | lien d'où venait le votant, si différent |
| `ip_tronquee` | inet | /24 conservé seulement |
| `pays` | text | déduit de l'indicatif |
| `empreinte_appareil` | text | |
| `etat` | enum | `valide`, `invalide` |
| `invalide_le` / `invalide_par` / `motif_invalidation` | | annulation motivée, jamais de suppression |

**Contrainte centrale** : index unique partiel `(edition_id, votant_id, categorie_id, jour_vote) WHERE etat = 'valide'`. C'est la base de données qui applique la règle « 1 vote par numéro, par catégorie et par jour », pas le code.
Autres index : `(participation_id, etat)`, `(edition_id, cree_le)`, `(ip_tronquee, cree_le)` pour la détection d'anomalies.

### 3.13 `jures`

`id` · `edition_id` (FK) · `nom` · `fonction` · `email` · `telephone` · `photo_url` · `publie` (bool — affichage sur la page édition) · `categories_affectees` (uuid[]) · `token_invitation` · `token_expire_le` · `derniere_connexion_le` · `notation_cloturee_le`.

### 3.14 `criteres_jury`

`id` · `edition_id` (FK) · `nom` (« Argumentaire commercial ») · `aide` (une ligne d'explication) · `poids` (int) · `note_max` (int) · `ordre` · `verrouille_le` (plus modifiable dès que la notation a commencé).

### 3.15 `notes`

`id` · `jure_id` (FK) · `participation_id` (FK) · `critere_id` (FK) · `valeur` (numeric) · `commentaire` (text) · `etat` (enum : `brouillon`, `validee`, `verrouillee`) · `validee_le` · `maj_le`.
Index unique `(jure_id, participation_id, critere_id)`. Une note `validee` n'accepte plus d'écriture (règle applicative + politique de ligne) ; la clôture de l'édition passe tout en `verrouillee`.
Une table dérivée ou une vue `notes_agregees` expose par participation : moyenne pondérée, écart-type, nombre de jurés ayant validé — **visible de l'administration seule**.

### 3.16 `resultats`

`id` · `edition_id` · `prix_id` · `participation_id` · `rang` · `score_public` (0–1) · `score_jury` (0–1) · `score_ca` (0–1) · `score_final` · `votes_comptes` (int, figé) · `note_moyenne` (figée) · `ca_retenu` (figé) · `calcule_le` · `publie_le` · `calcule_par` · `hash_journal_a_la_cloture` (racine de la chaîne d'audit au moment du gel).
Les valeurs sont **figées à la clôture** : la page publique lit `resultats`, jamais un calcul en direct. Un recalcul crée une nouvelle version et laisse une trace au journal.

### 3.17 `partenaires` et `partenaires_edition`

`partenaires` : `id` · `nom` · `logo_url` (SVG de préférence) · `site_url` · `type` (enum : `institutionnel`, `sponsor_leader`, `sponsor_epreuve`, `technique`, `media`, `personnalite`) · `description`.
`partenaires_edition` : `id` · `edition_id` · `partenaire_id` · `niveau` · `role_affiche` (« Parrain », « Mentor », « Sponsor d'épreuve ») · `ordre` · unique `(edition_id, partenaire_id)`.
Le parrain et la mentor sont des `partenaires` de type `personnalite` avec un `role_affiche`, ce qui évite une table de plus.

### 3.18 `demandes`

`id` · `type` (enum : `partenariat`, `preinscription`, `contact`, `presse`) · `organisation` · `nom` · `fonction` · `email` · `telephone` · `type_partenariat` · `budget_indicatif` · `message` · `source_page` · `etat` (enum : `nouveau`, `en_cours`, `traite`, `sans_suite`) · `assignee_a` · `cree_le` · `traite_le` · `consentement_contact` (bool) · `ip_tronquee`.

### 3.19 `contenus`

`id` · `type` (enum : `page`, `actualite`, `media_presse`, `galerie`, `texte_phase`, `faq`) · `edition_id` (nullable) · `slug` · `titre` · `chapo` · `blocs` (jsonb — structure en blocs typés) · `image_couverture` · `publie_le` · `auteur_id` · `maj_le` · `seo_titre` · `seo_description`.
`medias` : `id` · `contenu_id` (nullable) · `edition_id` (nullable) · `type` (`image`, `video`, `document`) · `url` · `largeur` · `hauteur` · `alt` · `legende` · `credit` · `poids_octets`.

### 3.20 `utilisateurs` (back-office)

`id` · `nom` · `email` (unique) · `role` (enum : `super_admin`, `editeur`, `moderateur`) · `mot_de_passe_hash` · `deux_facteurs_actif` · `deux_facteurs_secret` · `derniere_connexion_le` · `desactive_le`.

### 3.21 `journal_audit` (ajout seul, chaîné)

| Champ | Type | Notes |
| --- | --- | --- |
| `id` | bigserial | ordre strict |
| `cree_le` | timestamptz | |
| `acteur_type` | enum | `admin`, `jure`, `votant`, `systeme` |
| `acteur_id` | text | |
| `action` | text | `vote.cree`, `vote.invalide`, `votes.ouverts`, `votes.clos`, `notes.validees`, `resultats.calcules`, `resultats.publies`, `candidate.publiee`, `edition.phase_changee`, `consentement.enregistre`… |
| `cible_type` / `cible_id` | text | |
| `details` | jsonb | avant/après pour les modifications |
| `ip_tronquee` | inet | |
| `hash_precedent` | text | SHA-256 de la ligne précédente |
| `hash` | text | SHA-256 de (contenu de la ligne + `hash_precedent`) |

Aucune mise à jour ni suppression autorisée (droits restreints en base). Une fonction de vérification parcourt la chaîne et signale la première rupture. Le `hash` de la dernière ligne au moment du gel est recopié dans `resultats.hash_journal_a_la_cloture` et peut être publié comme preuve d'intégrité.

## 4. Tables de travail

- `compteurs_votes` (`participation_id`, `votes_valides`, `maj_le`) : consolidation périodique depuis Redis, pour éviter un `count(*)` à chaque affichage.
- `anomalies` (`id`, `edition_id`, `participation_id`, `type`, `score`, `details` jsonb, `detectee_le`, `traitee_le`, `traitee_par`, `decision`) : alimente la vue « anomalies » du back-office.
- `evenements_analytics` : non stocké en base — délégué à l'outil d'analytics, sans donnée personnelle.

## 5. Règles d'intégrité à implémenter en base

1. `editions` : `poids_public + poids_jury + poids_ca = 1`.
2. `votes` : index unique partiel `(edition_id, votant_id, categorie_id, jour_vote) WHERE etat = 'valide'`.
3. `votes` : insertion refusée hors de la fenêtre `regles_de_vote.ouverture → fermeture` (déclencheur).
4. `participations` : unique `(edition_id, candidate_id)`.
5. `notes` : unique `(jure_id, participation_id, critere_id)` ; écriture refusée si `etat <> 'brouillon'`.
6. `consentements` : unique `(participation_id, type)`.
7. `journal_audit` : `UPDATE` et `DELETE` révoqués pour tous les rôles applicatifs.
8. `candidates.slug` unique et immuable après la première publication (sinon les liens partagés meurent).
9. Suppression d'une édition interdite s'il existe des votes rattachés.
10. Politique de sécurité au niveau des lignes : un juré n'accède qu'à ses propres `notes` et aux `participations` de ses catégories affectées ; aucun accès aux `votes`.

## 6. Durées de conservation

| Donnée | Durée | Déclencheur de purge |
| --- | --- | --- |
| `otp_demandes` | 30 jours | tâche quotidienne |
| `votes` (lignes détaillées avec IP et empreinte) | 6 mois après la proclamation `[À VALIDER V19]` | anonymisation : suppression de `ip_tronquee`, `empreinte_appareil`, `votant_id` |
| `votants` | 6 mois après la proclamation | suppression |
| Agrégats (`compteurs_votes`, `resultats`) | sans limite | — |
| `candidates.piece_identite_ref` | suppression après la cérémonie | tâche manuelle confirmée, tracée au journal |
| `demandes` | 2 ans | tâche annuelle |
| `journal_audit` | 5 ans | — |

## 7. Ce que le modèle rend possible sans développement supplémentaire

- Changer la pondération, les règles de vote, les prix, les critères du jury ou les zones d'une édition à l'autre.
- Dupliquer l'édition 2026 pour créer l'édition 2027 en conservant partenaires et candidates.
- Activer ou désactiver la demi-finale de vente publique (V8).
- Passer d'un vote par catégorie à un vote global (`regles_de_vote.portee`).
- Masquer ou afficher les compteurs, ouvrir ou fermer les votes, changer la phase de l'accueil.
- Ajouter un prix 100 % public ou un prix attribué par l'organisateur.
- Afficher ou masquer le chiffre d'affaires et le niveau d'études selon le consentement réel de chaque candidate.
