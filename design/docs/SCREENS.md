# Inventaire des écrans

Chaque écran existe en trois formes : `screens/png/<Nom>.png` (capture pleine page), `screens/html/<Nom>.html` (HTML statique rendu) et `source-dc/<Fichier>.dc.html` (source de la maquette avec sa logique d'état). Largeur de maquette : 1440 px (pages publiques et back-office), 1280 px (jury), 390 px (mobile). Toutes les pages ordinateur sont fluides et doivent fonctionner à 360 px.

Légende des colonnes « Données » : noms de tables de `data-model.md`.

---

## 1. Accueil — `/`

L'accueil a deux versions, choisies selon `editions.phase_courante` de l'édition courante.

| Écran | Fichier source | Quand | Variantes capturées |
| --- | --- | --- | --- |
| `Accueil-active` | `Main.dc.html` | phases `inscriptions_ouvertes`, `competition_en_cours`, `votes_ouverts`, `votes_clos` | `--inscriptions-ouvertes`, `--competition-en-cours`, `--votes-clos` (défaut : votes ouverts) |
| `Accueil-terminee` | `Accueil-terminee.dc.html` | phases `resultats`, `hors_saison` | `--hors-saison` (défaut : résultats) |
| `M-Accueil` | `M-Accueil.dc.html` | version mobile, phase votes ouverts | — |

**Accueil-active — sections dans l'ordre** : en-tête de phase sur fond nuit (sur-titre, titre, sous-titre, action principale, « Comment ça marche », compte à rebours si votes ouverts, visuels de finalistes) · bandeau rose · « Le concours en 30 secondes » (3 temps) · finalistes avec onglets de catégorie (phases compétition et votes) **ou** bloc « C'est pour toi si… » (phase inscriptions) · « Comment on gagne » (pondération + prix) · frise des 6 étapes avec étape courante · chiffres 2025 · « Pas un concours de beauté » + Gouli & Co · FAQ du vote · partenaires · double appel à l'action · pied de page.

Textes par phase : voir l'objet `H` dans `source-dc/Main.dc.html`. En production, ces textes viennent de `contenus` (type `texte_phase`) saisis dans l'assistant d'édition, étape 10.

**Accueil-terminee — sections** : bandeau secondaire 2027 (champ `editions.bandeau_secondaire`, V23) · lauréates (prix `score_global`, depuis `resultats`) · bilan chiffré figé à la clôture · autres prix · retour en images (galerie + vidéo de cérémonie) · le concours expliqué en 4 étapes · prochaine édition (calendrier de l'édition brouillon, inscription « être prévenue ») · remerciements partenaires · citation.

**Données** : `editions`, `phases`, `participations` (finalistes publiées), `prix`, `resultats`, `partenaires_edition`, `contenus`.
**Interactions** : onglets Autodidacte / Diplômée (filtre local), compte à rebours (bascule visuelle en « Votes clos » à l'échéance sans action humaine), FAQ dépliable (`<details>`).

---

## 2. Site public — ordinateur

| Écran | Route | Données | États et interactions |
| --- | --- | --- | --- |
| `Concept` | `/le-concept` | `contenus` (page) | Statique. Citations éditables. |
| `Edition-2026` | `/edition/[annee]` | `editions`, `zones`, `categories`, `phases`, `prix`, `jures` (publiés), `partenaires_edition` | Étape sans date → « Dates à venir ». Jury non publié → bloc masqué. Demi-finale désactivée → absente. Ancre `#classement` (méthode de calcul). |
| `Finalistes` | `/edition/[annee]/finalistes` | `participations` (statut finaliste, publiée, consentement nom+photo), `categories`, `zones`, `regles_de_vote` | Onglets catégorie + puces zone (filtres locaux). Vide → « Aucune finaliste dans cette zone » + Réinitialiser. Variante `--non-publiee`. Votes clos → bouton remplacé par « Voir la fiche ». |
| `Fiche-candidate` | `/vote/[slug]` (`?src=`) | `candidates`, `participations`, `consentements`, `votants` (session), `votes` | Bouton Voter → modale numéro → code → merci (interactif dans la source). États : ouvert, déjà voté (`--deja-vote`), pas ouvert, clos (`--votes-clos`), retirée, hors ligne. Vidéo en façade : iframe YouTube chargée au clic. Partage WhatsApp / Facebook / copier. Open Graph généré (brief §13.1). |
| `Palmares` | `/palmares`, `/palmares/[annee]` | `resultats`, `prix`, `participations`, `consentements` | Sélecteur d'édition. Édition sans résultats → « Résultats le [date] ». CA et niveau d'études affichés seulement avec consentement, jamais remplacés. |
| `Candidater` | `/candidater` | `editions`, `zones`, `categories`, `phases` (inscription) | Test d'éligibilité en 3 questions (âge, zone, diplôme) avec réponse immédiate. Lien `wa.me` avec message prérempli. Inscriptions fermées → message + être prévenue (V20). |
| `Devenir-partenaire` | `/devenir-partenaire` | `demandes` (type partenariat), `partenaires` | Registre sombre, vouvoiement. Formulaire : erreurs par champ, échec serveur avec repli téléphone, succès (`--succes`). Téléchargement du dossier PDF. |
| `Actualites` | `/actualites`, `/presse` | `contenus` (actualite, media_presse, galerie), `medias` | Section vide → masquée. Kit presse en liste de téléchargements. |
| `Archives` | `/archives`, `/edition/2025` | `editions` (publiées), `resultats`, `medias` | Tuiles d'éditions (terminée, en cours, à venir). Galerie vide → masquée. |
| `Contact` | `/contact` | `demandes` (type contact) | Choix du motif (4 boutons). Motif « problème pour voter » → FAQ + WhatsApp support. |
| `Reglement` | `/reglement-des-votes` (+ gabarit des 3 autres pages légales) | `regles_de_vote.reglement_version`, `contenus` | Sommaire ancré, version datée, bouton imprimer. Les articles reprennent brief §6.8. |

---

## 3. Mobile et parcours de vote (390 px)

| Écran | Rôle |
| --- | --- |
| `M-Accueil` | Accueil mobile, votes ouverts. Bandeau plein écran avec voile, compte à rebours 4 cases, finalistes en défilement horizontal. |
| `M-Finalistes` | Grille 2 colonnes, onglets catégorie, puces zone, compte à rebours compact. |
| `M-Fiche` | Fiche candidate. Nom sur la photo, bouton Voter et vignette vidéo au-dessus de la ligne de flottaison (marquée en pointillé à 844 px, **ne pas reproduire**). Barre Voter collante en bas. |
| `M-Vote-numero` | Étape 1 : feuille montante, indicatif +225 prérempli, clavier numérique (`inputmode="numeric"`), aide gratuité, « Pourquoi mon numéro ? ». |
| `M-Vote-code` | Étape 2 : 6 cases, collage automatique (`autocomplete="one-time-code"`), minuterie de renvoi, repli SMS ou changer de numéro. |
| `M-Vote-merci` | Étape 3 : confirmation pleine page, message WhatsApp prérempli, vote encore disponible dans l'autre catégorie. Animation ≤ 400 ms, désactivée si `prefers-reduced-motion`. |
| `M-Etats-vote` | Planche de référence : 8 états du bouton Voter, code faux, hors ligne, 7 messages d'erreur (microcopie du brief §6.5 et §11.2). |
| `M-Candidater` | Candidater mobile avec test d'éligibilité. |

Session vérifiée de 30 jours : si le numéro est déjà vérifié, les étapes 1 et 2 sautent (un seul appui).

---

## 4. Espace jury — `/jury` (non indexé, non lié sauf pied de page)

| Écran | Rôle | Données |
| --- | --- | --- |
| `Jury-connexion` | Lien magique par e-mail (et WhatsApp). Déconnexion après 2 h d'inactivité. | `jures` |
| `Jury-liste` | Finalistes de ses catégories, état (à noter / brouillon / validée), progression, filtres. | `jures`, `participations`, `notes` |
| `Jury-notation` | Vidéo (reprise mémorisée), 6 critères notés de 0 à 10 avec coefficient, commentaires, brouillon automatique, « Valider définitivement » actif seulement si tout est rempli, modale de confirmation, état verrouillé. | `criteres_jury`, `notes` |

Cloisonnement : politique de sécurité au niveau des lignes (data-model §5.10).

---

## 5. Back-office — `/admin` (deux facteurs, non indexé)

Gabarit commun : menu latéral `AdminNav` (248 px, passe au-dessus du contenu sur petit écran) + contenu fluide.

| Écran | Rôle | Données |
| --- | --- | --- |
| `Admin-tableau-de-bord` | Interrupteur des votes (fermeture confirmée par la saisie de CLOTURER, interactif), choix de la phase affichée, 6 indicateurs, votes par heure, alertes d'anomalie, top 5 par catégorie, avancement du jury, demandes. | `votes`, `compteurs_votes`, `anomalies`, `notes`, `demandes` |
| `Admin-editions` | Cycle de vie d'une édition (Brouillon → Lancée → Compétition → Votes ouverts → Votes clos → Résultats → Clôturée), liste des éditions et actions. | `editions` |
| `Admin-nouvelle-edition` | Assistant de lancement en 11 étapes (interactif) : point de départ (dupliquer / zéro), identité, zones, catégories, calendrier et phases, prix, vote et règlement, classement et jury, garants et partenaires, textes et accueil, vérification et lancement (saisie LANCER 2027). Variantes `--identite`, `--lancement`. | toutes les tables de configuration de l'édition |
| `Admin-edition` | Paramètres de l'édition en cours : onglets, pondération avec contrôle de somme (interactif), règles de vote, phases activables, contrôle de cohérence. | `editions`, `regles_de_vote`, `phases` |
| `Admin-cloture-edition` | Clôture en 8 étapes séquentielles (interactif) : fermer les votes, verrouiller le jury, vérifier le CA, calculer, publier, compléter après la cérémonie, données personnelles, archiver. Confirmation finale CLOTURER 2026. Bilan figé. | `votes`, `notes`, `resultats`, `candidates.piece_identite_ref`, `journal_audit` |
| `Admin-votes` | Anomalies avec score, tableau des votes (4 derniers chiffres seulement), filtres, export, invalidation par lot avec motif obligatoire (interactif). | `votes`, `anomalies`, `journal_audit` |
| `Admin-resultats` | Étapes gel → jury → vérification → publication, tableau par catégorie (jury, public, CA normalisés, score, écart rang public / jury, calculé en direct dans la source), racine d'audit, publication. | `resultats`, `journal_audit` |

**Écrans du back-office non maquettés** (à construire avec le même gabarit, tableau + fiche) : Candidates et participations, Jury (comptes, affectations, relances), Partenaires, Contenus, Demandes, Journal d'audit. Spécifications : brief §8.2.

---

## 6. Composants partagés

`Header`, `Footer`, `CandidateCard`, `AdminNav` : voir `docs/COMPONENTS.md`. Leurs captures sont dans `screens/png/`.

## Cycle de vie de l'édition → effets sur le site public

| Action back-office | Effet public |
| --- | --- |
| Lancer l'édition (assistant, étape 11) | `/edition/[annee]` publiée, accueil « Inscriptions ouvertes », lien WhatsApp actif. Année, slug et catégories verrouillés. |
| Changer de phase (tableau de bord) | L'accueil change de version et de textes. Le bouton Voter de l'en-tête n'apparaît qu'en phase votes ouverts. |
| Fermer les votes (clôture, étape 1) | Accueil « Votes clos », boutons Voter remplacés, compteurs gelés, racine d'audit calculée. |
| Publier les résultats (clôture, étape 5) | Accueil « compétition terminée » (résultats), palmarès publié. |
| Archiver (clôture, étape 8) | Édition en lecture seule, archive publique, accueil hors saison ou édition suivante. |
