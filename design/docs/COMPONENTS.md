# Composants

Noms alignés sur le brief (§5 et §10.6). « Vu dans » renvoie aux captures de `screens/png/`. Valeurs : `tokens/tokens.css`.

## Structure

### `Header`
- Props : `active` (`accueil` | `concept` | `edition` | `palmares` | `candidater` | `partenaire` | `autre`), `showVote` (vrai seulement en phase `votes_ouverts`), `variant` (`clair` | `sombre`), `compact` (mobile).
- Ordinateur : barre utilitaire 36 px (Médias & actualités, Archives, Contact, WhatsApp) + barre principale 80 px (logo-texte 44 px, 5 liens, bouton VOTER rose).
- Mobile : 64 px, logo 34 px, VOTER compact, bouton menu (`aria-label="Ouvrir le menu"`). Menu déroulant : brief §4.
- Lien actif : couleur `--rose-600` + soulignement intérieur 3 px.
- Variante sombre : page partenaire (logo blanc).
- Vu dans : `Header`, toutes les pages.

### `Footer`
- Fond `--nuit-900`. Colonnes : logo + accroche, nous joindre (WhatsApp + 2 numéros), bureaux (Yopougon, Gagnoa), informations (pages légales + « problème pour voter »). Partenaires institutionnels. Mention « Issu du concept Splendide de Gouli & Co » + logo. Réseaux. Lien discret « Espace jury ».
- Vu dans : `Footer`.

### `AdminNav`
- Props : `active`. Logo blanc, édition courante + phase, 10 entrées avec badges de compteur (votes à traiter, demandes), utilisateur et rôle en pied.
- Vu dans : `AdminNav`, écrans `Admin-*`.

## Vote

### `CandidateCard`
- Props : `participation` (prénom, nom, numéro, catégorie, zone, activité, slug, photo), `mode` (`vote` | `fiche` | `clos` | `deja` | `retiree`), `compact`.
- Photo 4:5 cliquable vers la fiche, nom, `CategoryBadge` (plein), `ZoneBadge` (contour), activité (masquée en compact), action en bas.
- États : normal, squelette (chargement), retirée (opacité 0,7).
- Vu dans : `CandidateCard`, `Finalistes`, `M-Finalistes`, `Accueil-active`.

### `VoteButton`
- Variantes : principal (64 px ordinateur / 56 px mobile), carte (48 px), collant (barre basse mobile).
- États : repos, survol/appui (`--rose-600`), chargement (libellé remplacé), succès (coche, 1,5 s, `--succes`), déjà voté, pas encore ouvert, clos, retirée, hors ligne (bandeau + Réessayer).
- Libellé : `VOTER POUR {PRÉNOM}`.
- Vu dans : `M-Etats-vote`, `Fiche-candidate`.

### `VoteFlow` (modale)
- Mobile : feuille montante. Ordinateur : modale centrée 480 px. Ouverture 200 ms, fermeture 150 ms.
- Étapes : `PhoneStep` (indicatif + numéro), `OtpStep` (6 cases), `ConfirmStep`. Indicateur 1/2, 2/2.
- Saute directement à la confirmation si la session vérifiée existe.
- Erreurs : `M-Etats-vote` (texte exact).
- Vu dans : `M-Vote-numero`, `M-Vote-code`, `M-Vote-merci`, `Fiche-candidate` (cliquer Voter dans la source).

### `OtpInput`
- 6 cases 60–64 px, `inputmode="numeric"`, `autocomplete="one-time-code"`, collage d'un code entier.
- États : vide, saisie (case active rose + halo `--rose-50`), erreur (bord `--alerte`, fond `--alerte-50`, secousse 200 ms), validé.

### `Countdown`
- Variantes : large (4 cases jours / heures / min / s, fond `--nuit-800`, secondes en `--rose-300`), compact (une ligne Anton).
- États : actif, dernière heure (battement lent), expiré (bascule « Votes clos »). `role="timer"` + `aria-label` complet.

### `ShareRow`
- WhatsApp (plein `--vert-wa`, texte noir), Facebook, Copier le lien (« Lien copié ! » 1,5 s). `navigator.share` si disponible.

### `VideoFacade`
- Vignette locale + bouton lecture rose 80–96 px + durée. Iframe YouTube chargée au clic seulement. État vidéo absente : bloc retiré.

## Contenu

| Composant | Description | Vu dans |
| --- | --- | --- |
| `PhaseHero` | Sur-titre pilule, titre Anton sur 3 lignes avec dernière ligne rose, sous-titre, action principale selon la phase. | `Accueil-active*`, `Accueil-terminee*` |
| `StepTimeline` | Horizontale (ordinateur) ou verticale (mobile). États : passée (noir), en cours (rose + halo), à venir (contour gris), date inconnue (« Dates à venir »). | `Accueil-active`, `Edition-2026`, `M-Accueil` |
| `StatCard` / `StatRow` | Grand chiffre Anton + libellé + année / source. Clair ou sombre. | `Accueil-active`, `Devenir-partenaire` |
| `PrizeCard` | Intitulé, montant Anton, mode d'attribution. Variantes contour, pleine rose, sombre. | `Accueil-active`, `Edition-2026` |
| `WeightBar` | Barre 100 % découpée jury / public / ventes, libellés dans les segments. | `Accueil-active`, `Edition-2026` |
| `WinnerCard` | Photo 4:5 avec voile et montant, prix, nom, activité, CA (si consentement). | `Accueil-terminee`, `Palmares` |
| `CategoryCard` | Icône, nom, description en mots simples, prix. | `Concept`, `Candidater` |
| `EligibilityWizard` | 3 questions à boutons, réponse immédiate (oui / pas cette année / encore une réponse). | `Candidater`, `M-Candidater` |
| `QuoteBlock` | Citation Anton en capitales, fond nuit ou gris. | `Concept`, `Accueil-*` |
| `FaqItem` | `<details>` avec icône plus. | `Accueil-active`, `Contact` |
| `PartnerGrid` | Tuiles de logos (gris), par niveau. | Pages publiques |
| `TierTable` | Tableau des niveaux de partenariat (sans prix). | `Devenir-partenaire` |
| `PartnerForm` / `ContactForm` | Champs à libellé visible, erreurs reliées par `aria-describedby`. | `Devenir-partenaire`, `Contact` |
| `EditionSwitcher` | Onglets segmentés par année. | `Palmares` |
| `CtaDouble` | Bloc candidater (rose 600) + bloc partenaire (nuit). | Accueil, Concept |

## Primitives

| Primitive | Spécification |
| --- | --- |
| `Button` | Pilule, 44–64 px. Variantes : `primaire` (rose 500, texte blanc gras), `secondaire` (contour 2 px noir), `sombre` (nuit 900), `whatsapp` (vert WA, texte noir), `danger` (contour alerte), `fantome-sur-sombre` (contour blanc). Désactivé : fond gris 200, texte gris 600. |
| `Badge` | `CategoryBadge` plein (rose 50 / rose 700), `ZoneBadge` contour (gris 400), états (succès, avert, alerte, neutre). |
| `Chip` / `SegmentedTabs` | Puces de filtre 44 px (actif noir), onglets segmentés dans un fond gris 50. |
| `FormField` | Libellé 14–15 px gras, champ 46–56 px, bord 2 px gris 200, focus rose 600. États : repos, focus, erreur (bord + message alerte), désactivé. |
| `Switch` | 52 × 30 px, piste verte active, `role="switch"`. |
| `ConfirmDialog` | Modale `alertdialog` avec saisie d'un mot de confirmation, bouton actif seulement si le mot est exact. Utilisée pour fermer les votes, invalider un lot, valider les notes, lancer, clôturer. |
| `Stepper` | Liste verticale d'étapes (assistant) ou séquentielle verrouillée (clôture) : faite (vert + coche), en cours (rose), verrouillée (gris). |
| `DataTable` | En-têtes 12 px capitales gris 600, lignes séparées gris 100, défilement horizontal dans un cadre sous 720 px, export CSV. |
| `ImagePlaceholder` | Uniquement en maquette (hachures) : remplacer par `next/image`. |

## Icônes (Lucide, trait 2 px)

heart (voter), message-circle (WhatsApp), facebook, link, play, calendar, map-pin, graduation-cap, store, trophy, clock, download, phone, check, x, arrow-right, arrow-left, shield-check, users, alert-triangle, lock, search, file-text, video, id-card, plus, menu, printer.
