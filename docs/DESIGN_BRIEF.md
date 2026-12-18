# Detailed Design Brief — Site Splendide Compétition

**Porteur** : ENTREPRISE GOULI-CO · **Produit** : site web multi-éditions de Splendide Compétition
**Version** : 1.0 — 4 novembre 2026 · **Auteur** : lead product design
**Source** : `docs/BRIEF.md`. Aucun fichier n'était présent dans `docs/sources/` au moment de la rédaction.

> ### Avertissement sur les sources
> Le dossier `docs/sources/` est **vide**. Tout ce qui devait être extrait des fichiers (valeurs hexadécimales exactes, noms de polices réels, logos vectoriels, photos, chiffres de la plaquette 2026) est donc marqué `[HYPOTHÈSE]` et doit être repris une fois les sources déposées. Les sections 10 (design system) et 11 (contenus) sont les plus concernées.
> `[HYPOTHÈSE]` = choix de conception pris par défaut, à confirmer. `[À VALIDER]` = décision qui appartient à ENTREPRISE GOULI-CO. Les 24 points `[À VALIDER]` sont consolidés en section 16.

---

## Sommaire

1. [Résumé](#1-résumé)
2. [Objectifs et indicateurs](#2-objectifs-et-indicateurs)
3. [Personas et parcours](#3-personas-et-parcours)
4. [Arborescence](#4-arborescence)
5. [Spécifications page par page](#5-spécifications-page-par-page)
6. [Système de vote](#6-système-de-vote)
7. [Espace jury](#7-espace-jury)
8. [Back-office](#8-back-office)
9. [Modèle de données](#9-modèle-de-données)
10. [Design system](#10-design-system)
11. [Contenus et microcopie](#11-contenus-et-microcopie)
12. [Exigences techniques](#12-exigences-techniques)
13. [SEO, partage social et mesure](#13-seo-partage-social-et-mesure)
14. [Conformité](#14-conformité)
15. [Livraison](#15-livraison)
16. [Hypothèses, risques et décisions à valider](#16-hypothèses-risques-et-décisions-à-valider)

---

## 1. Résumé

**Le site est d'abord une machine à voter, et accessoirement une vitrine.** Tout le reste du dispositif — vitrine, dossier partenaire, recrutement des candidates, archives — se greffe sur cette colonne vertébrale. La conception part donc de la fiche candidate vue sur un Android d'entrée de gamme, ouverte depuis un lien WhatsApp, et remonte vers le reste du site.

Le site en dix lignes :

1. Un site public multi-éditions (2025 en archive, 2026 en cours, 2027 à venir) dont la page d'accueil change de visage selon la **phase** de l'édition courante.
2. Le cœur fonctionnel est la **finale digitale** : une fiche par finaliste, sa vidéo de vente, un bouton Voter, un partage WhatsApp soigné.
3. Le vote est **gratuit et vérifié par un code OTP envoyé sur WhatsApp**, avec repli SMS : c'est le seul dispositif à la fois accessible au public cible et défendable face à un prix d'un million de FCFA.
4. Un **espace jury privé** : vidéos, grille de critères paramétrable, brouillon puis validation définitive, cloisonnement total entre jurés.
5. Un **back-office en français** utilisable par une équipe non technique : éditions, phases, candidates, votes, jury, résultats, partenaires, contenus.
6. Le résultat final combine **public, jury et chiffre d'affaires** selon une pondération propre à chaque édition, avec une formule de normalisation publiée.
7. Tout ce qui varie d'une édition à l'autre est en base de données : zones, catégories, prix, critères, règles de vote, pondérations, textes de phase.
8. Deux registres visuels cohabitent : **rose, énergie et tutoiement** pour le grand public et les candidates ; **bleu nuit, chiffres et vouvoiement** pour les partenaires.
9. Budget de performance strict : la fiche candidate tient en **moins de 180 Ko hors vidéo** et s'affiche en moins de 2,5 s en 3G.
10. Les vidéos ne sont pas hébergées par le site : elles sont intégrées depuis YouTube via une façade cliquable, pour ne payer ni la bande passante ni le pic de charge.

### Périmètre MVP (indispensable avant la finale digitale 2026)

| Dans le MVP | Hors MVP (V2) |
| --- | --- |
| Accueil avec ses 5 états de phase | Préinscription en ligne avec formulaire complet |
| Le concept · L'édition 2026 · Contact · Pages légales | Espace presse structuré, kit presse téléchargeable |
| Liste des finalistes + fiche candidate + vote OTP | Archives riches (galeries par édition, chiffres détaillés) |
| Palmarès 2025 (page simple) | Médias & actualités avec articles |
| Devenir partenaire (page + formulaire + PDF) | Classement public en temps réel animé |
| Espace jury complet | Multilingue, notifications push, espace candidate |
| Back-office : éditions, phases, candidates, votes, jury, résultats | Back-office contenus avancé (éditeur de pages libre) |

### Décisions de conception clés

| # | Décision | Justification courte |
| --- | --- | --- |
| D1 | Identification du votant par **OTP WhatsApp, repli SMS** | 100 % du public cible a un numéro ; WhatsApp est le canal d'arrivée ; coût unitaire très inférieur au SMS |
| D2 | **Une URL courte par candidate** (`/vote/prenom-nom`) avec aperçu social généré | Le lien est l'unité de diffusion réelle de la campagne |
| D3 | **Vidéos intégrées depuis YouTube**, jamais hébergées | Coût, fiabilité et résistance au pic de charge |
| D4 | **Phases d'édition** pilotées en base, pas de déploiement pour changer l'accueil | L'équipe doit pouvoir ouvrir et fermer les votes seule |
| D5 | **Journal d'audit chaîné par hachage** + gel des résultats à la clôture | La crédibilité du concours est le vrai livrable |
| D6 | Back-office **sur mesure et minimal**, pas de CMS généraliste | Profil non technique, vocabulaire métier du concours |
| D7 | Pondération **jury / public / chiffre d'affaires** paramétrable, formule publiée | Les trois comptent déjà dans le récit de 2025 |
| D8 | **Pas de compteur de votes affiché en direct** par défaut, classement masqué dans les dernières heures | Évite l'effet de meute et les accusations de manipulation |

---

## 2. Objectifs et indicateurs

**Conclusion : le site est jugé sur un seul chiffre — le nombre de votants uniques vérifiés pendant la finale digitale.** Les autres indicateurs expliquent ce chiffre ou mesurent les objectifs secondaires.

### Objectifs par ordre de priorité

| Rang | Objectif | Traduction produit |
| --- | --- | --- |
| 1 | Faire voter en moins de 30 s depuis un lien partagé | Fiche candidate ultra-légère, bouton Voter au-dessus de la ligne de flottaison, OTP en 2 écrans |
| 2 | Présenter le concept et rassurer | Chiffres 2025, palmarès, partenaires institutionnels, couverture média |
| 3 | Convertir partenaires et sponsors | Page dédiée en registre sobre, dossier téléchargeable, formulaire qualifiant |
| 4 | Recruter les candidates suivantes | Page Candidater en langage très simple, éligibilité en 3 questions, bouton WhatsApp |
| 5 | Archiver chaque édition | Modèle multi-éditions dès la V1, pages d'archive indexables |

### Indicateurs et cibles proposées

Toutes les cibles ci-dessous sont des propositions à arbitrer. `[À VALIDER — V1]`

| Indicateur | Définition | Cible proposée | Source |
| --- | --- | --- | --- |
| Votants uniques vérifiés | Numéros distincts ayant validé au moins un OTP pendant la finale | **15 000** sur la durée de la finale `[HYPOTHÈSE]` | Base |
| Taux visite → vote | Votes validés ÷ visiteurs uniques de fiches candidates | **≥ 35 %** | Analytics + base |
| Taux de complétion OTP | Codes validés ÷ codes demandés | **≥ 85 %** | Base |
| Temps médian visite → vote | Du premier affichage à la confirmation | **≤ 60 s** | Analytics |
| Partages par candidate | Clics sur les boutons de partage, par fiche | Médiane **≥ 50** par finaliste | Analytics |
| Votes par candidate référente | Votes attribués au lien d'une candidate (`?src=`) | Suivi, pas de cible | Base |
| Demandes de partenariat | Formulaires reçus | **20** sur la saison `[HYPOTHÈSE]` | Base |
| Préinscriptions | Candidates passées par le site vers WhatsApp ou le formulaire | **500** pour l'édition suivante (vs 350 en 2025) | Base + clic sortant |
| Performance | LCP mobile p75 de la fiche candidate | **≤ 2,5 s** | Mesure terrain |
| Disponibilité | Pendant la fenêtre de vote | **≥ 99,9 %** | Supervision |
| Taux de votes annulés | Votes invalidés après contrôle ÷ total | **≤ 2 %** | Journal d'audit |

Un tableau de bord unique dans le back-office affiche ces chiffres ; pendant la finale, il se rafraîchit en continu.

---

## 3. Personas et parcours

**Conclusion : cinq parcours doivent fonctionner sans accroc ; le premier concentre 90 % du trafic et 100 % du risque.**

### 3.1 Awa, 34 ans — la votante (parcours critique)

Vendeuse de pagnes au marché, Android d'entrée de gamme, forfait data journalier, WhatsApp est son internet. Elle reçoit un message de sa cousine candidate : « Vote pour moi, c'est gratuit ».

| Étape | Écran | Attendu | Risque |
| --- | --- | --- | --- |
| 1 | Aperçu WhatsApp | Photo de la candidate + « Vote pour Sadia » | Aperçu vide = pas de clic |
| 2 | Fiche candidate | Photo, nom, catégorie, bouton **Voter** visibles sans défiler, en moins de 2,5 s | Page lente = abandon |
| 3 | Modale numéro | Clavier numérique, indicatif +225 prérempli, un seul champ | Champ trop complexe |
| 4 | Modale code | 6 chiffres, collage automatique depuis WhatsApp si possible, lien « Je n'ai pas reçu le code » après 30 s | Code non reçu |
| 5 | Confirmation | « Merci ! Ton vote pour Sadia est enregistré. » + partage + prochain vote possible | Doute sur la prise en compte |
| 6 | Retour | Elle partage à son tour dans 3 groupes | — |

**Objectif : 30 secondes, 4 interactions, aucun texte à lire plus long qu'une ligne.**

### 3.2 Mariam, 26 ans — la candidate potentielle

Niveau 3e, vend des produits cosmétiques sur Facebook. Elle a vu une story sur la cérémonie. Elle veut savoir si « c'est pour elle » et si c'est payant.

Parcours : accueil → *Candidater* → trois questions d'éligibilité (âge, zone, niveau d'études) → réponse immédiate (« Oui, tu peux t'inscrire » / « Pas cette année : l'édition 2026 concerne Abidjan et le Ghô ») → ce qu'il faut préparer (vidéo de 3 min, pièce d'identité) → bouton **M'inscrire sur WhatsApp**.
Contraintes : phrases de moins de 12 mots, une idée par bloc, icônes systématiques, vidéo explicative de 60 s en haut de page, mention « Inscription 100 % gratuite » répétée.

### 3.3 M. Koné — le décideur partenaire

Directeur communication d'une entreprise, sur ordinateur, 4 minutes d'attention. Il cherche : combien ça coûte, ce qu'il obtient, qui y était déjà.

Parcours : lien reçu par e-mail → *Devenir partenaire* → bandeau sobre bleu nuit avec les chiffres 2025 → logos des institutions et médias 2025 → formules de partenariat → cas ADN Consulting et Flash → **Télécharger le dossier (PDF)** → formulaire (organisation, fonction, type de partenariat envisagé, budget indicatif, message) → confirmation + rappel du délai de réponse.
Le registre change : vouvoiement, fond sombre, pas de point d'exclamation, chiffres sourcés.

### 3.4 Mme Diallo — la jurée

Professionnelle, 10 vidéos à noter en 2 soirées, souvent sur téléphone. Elle reçoit un lien d'activation par e-mail ou WhatsApp.

Parcours : lien magique → définition du mot de passe → liste des finalistes de sa catégorie avec état (à noter / brouillon / validée) → fiche de notation : vidéo intégrée, un curseur ou une saisie par critère, commentaire facultatif, **Enregistrer le brouillon** → quand tout est rempli : **Valider définitivement** avec confirmation explicite (« Après validation, vous ne pourrez plus modifier vos notes »).
Elle ne voit jamais : les votes du public, les notes des autres jurés, le classement.

### 3.5 Awa K. — l'administratrice ENTREPRISE GOULI-CO

Profil non technique, sur ordinateur portable. Trois moments de vérité :

- **Avant** : créer l'édition 2026, ses zones, catégories, prix, phases et dates, ses critères jury, sa pondération ; importer les finalistes et leurs vidéos ; ouvrir les votes d'un seul interrupteur.
- **Pendant** : suivre le tableau de bord en direct, traiter les alertes d'anomalie, annuler des votes avec motif, répondre aux demandes de support.
- **Après** : clôturer (gel), vérifier le calcul, corriger si besoin le chiffre d'affaires saisi, publier les résultats, exporter le journal.

Chaque action destructive ou irréversible demande une confirmation écrite et laisse une trace nominative.

---

## 4. Arborescence

**Conclusion : trois niveaux maximum, un menu de cinq entrées, et un chemin direct « lien → fiche → vote » qui ne passe par aucune autre page.**

Arborescence complète : `docs/sitemap.mmd` (Mermaid).

### Navigation principale (mobile)

Barre supérieure fixe : logo (retour accueil) · bouton **Voter** (visible uniquement en phase de votes ouverts, en rose plein) · icône menu.

Menu déroulant, dans cet ordre :

1. **Voter** *(phase votes ouverts uniquement)*
2. **Le concept**
3. **L'édition 2026**
4. **Palmarès**
5. **Candidater**
6. **Devenir partenaire**
7. Médias & actualités · Archives · Contact *(second niveau visuel, plus petit)*

Pied de page : contacts et WhatsApp, bureaux Yopougon et Gagnoa, réseaux sociaux, logos partenaires institutionnels, pages légales, mention « Issu du concept Splendide d'ENTREPRISE GOULI-CO » avec le logo ENTREPRISE GOULI-CO, lien discret *Espace jury*.

Le **back-office** et l'**espace jury** ne sont jamais liés depuis la navigation principale (pied de page uniquement pour le jury) et ne sont pas indexés.

### États de l'accueil selon la phase

La phase est un champ de l'édition courante, modifiable en back-office. Chaque phase redéfinit le bandeau principal, le bloc d'action et l'ordre des sections.

| Phase | Bandeau principal | Action principale | Bloc suivant |
| --- | --- | --- | --- |
| `hors_saison` | « Splendide Compétition revient » + visuel lauréates | *Voir le palmarès* | Chiffres 2025 → Concept → Partenaires |
| `inscriptions_ouvertes` | « Quelle vendeuse remportera le 1 000 000 FCFA ? » + date limite | *M'inscrire* (WhatsApp) | Qui peut s'inscrire → Étapes → Chiffres 2025 |
| `competition_en_cours` | « L'édition 2026 est en cours » + étape atteinte dans la frise | *Suivre les candidates* | Frise des étapes → Candidates → Partenaires |
| `votes_ouverts` | **Compte à rebours de clôture** + « Vote gratuit pour ta Splendide » | *Voter maintenant* → liste des finalistes | Finalistes (grille) → Règlement des votes → Partenaires |
| `votes_clos` | « Votes clos — résultats le [date] » | *Voir les finalistes* | Finalistes → Comment le classement est calculé |
| `resultats` | Lauréates en avant, montant du prix | *Voir le palmarès 2026* | Palmarès → Chiffres de l'édition → Remerciements partenaires |

`[HYPOTHÈSE]` J'ajoute la phase `votes_clos`, absente du brief : entre la fermeture des votes et la proclamation, il faut un état qui ne laisse ni le compte à rebours ni les résultats à l'écran.

Deux phases peuvent se chevaucher dans la réalité (inscriptions 2027 ouvertes pendant les résultats 2026). Le modèle gère donc **une phase principale affichée** et un **bandeau secondaire optionnel** paramétrable. `[À VALIDER]`

---

## 5. Spécifications page par page

Pour chaque page : objectif, contenus, composants, appels à l'action, états, puis wireframe textuel mobile et ordinateur.

Conventions des wireframes : `[ ]` conteneur, `( )` bouton, `«…»` texte, `▭` image, `▶` vidéo.

---

### 5.1 Accueil — `/`

**Objectif** : en trois secondes, faire comprendre ce qu'est le concours et proposer la seule action utile à la phase en cours.

**Contenus** : bandeau de phase (titre, sous-titre, visuel, action) · compte à rebours si votes ouverts · 4 chiffres clés 2025 · les 3 lauréates 2025 · pitch du concept en 4 lignes + lien · frise des étapes de l'édition · bande de logos partenaires · bloc double appel à l'action (candidater / devenir partenaire) · bloc médias (logos presse).

**Composants** : `HeroPhase`, `Countdown`, `StatCard`, `WinnerCard`, `StepTimeline`, `PartnerStrip`, `MediaStrip`, `CtaDouble`.

**Appels à l'action** : principal selon la phase (tableau §4) ; secondaires *Candidater* et *Devenir partenaire*.

**États** : chargement (squelettes sur les chiffres et les cartes) · édition courante non configurée → bascule automatique sur `hors_saison` · compte à rebours expiré → passage visuel à « Votes clos » sans attendre une action humaine · aucune lauréate saisie → le bloc disparaît, pas de vide.

```
MOBILE (360 px)                          ORDINATEUR (≥1024 px)
[logo]        (Voter)   ☰                [logo]   concept édition palmarès … (Voter)
[▭ visuel plein écran, voile sombre ]    [ ▭ visuel 16:9 à droite | texte à gauche ]
 «QUELLE VENDEUSE REMPORTERA»             «QUELLE VENDEUSE REMPORTERA LE 1 000 000 FCFA ?»
 «LE 1 000 000 FCFA ?»                    «Vote gratuit · clôture dans 2j 14h»
 «Vote gratuit · clôture 2j 14h»          ( VOTER MAINTENANT )  ( Voir les finalistes )
 ( VOTER MAINTENANT )                    [ 350 | 100 | 5,5M | 4M+  en une ligne ]
[ 00j 00h 00m compte à rebours ]         [ 3 cartes lauréates côte à côte ]
[ chiffres 2x2 : 350 · 100 · 5,5M · 4M+] [ concept 2 colonnes + image ]
[ carte lauréate ×3, défilement ]        [ frise horizontale des 7 étapes ]
[ « Ce n'est pas un concours de beauté »][ logos partenaires, 2 rangées ]
[ frise verticale des étapes ]           [ CTA double, pleine largeur ]
[ logos partenaires, grille 3 col. ]     [ pied de page 4 colonnes ]
[ (Candidater) (Devenir partenaire) ]
[ pied de page empilé ]
```

---

### 5.2 Le concept — `/le-concept`

**Objectif** : lever l'ambiguïté « concours de beauté » et installer la crédibilité du Programme Splendide.

**Contenus** : le Programme Splendide et l'autonomisation économique · ce qu'est et ce que n'est pas la compétition (deux colonnes « Ici on juge / On ne juge pas ») · les messages clés (« Les femmes pourraient apprendre et savoir vendre au lieu de se vendre… », « Celui ou celle qui sait vendre ne peut jamais mourir de faim… ») · les deux catégories expliquées · ENTREPRISE GOULI-CO, mission et cofondateurs (Djedje Bagnon Wilfried, Gouli Lou Djero Armel-Nadège épouse Djedje) · bureaux et site goulico.ci · distinction finaliste IMPACT JEUNE.

**Composants** : `ComparisonTwoCols`, `QuoteBlock`, `CategoryCard`, `FounderCard`, `StatCard`.

**Appels à l'action** : *Candidater*, *Devenir partenaire*.

**États** : page statique, aucun état vide. Les citations sont des contenus éditables.

```
MOBILE                                   ORDINATEUR
[ titre « UNE COMPÉTITION COMMERCIALE » ][ titre + chapô sur 8 colonnes ]
[ chapô 3 lignes ]                       [ 2 colonnes : « Ici on juge la vente »
[ ✓ ce qu'on juge  (liste à icônes) ]      | « Pas le physique » ]
[ ✗ ce qu'on ne juge pas ]               [ citation pleine largeur, fond bleu nuit ]
[ citation rose sur fond sombre ]        [ 2 cartes catégories côte à côte ]
[ catégorie Autodidacte ]                [ ENTREPRISE GOULI-CO : texte + 2 portraits ]
[ catégorie Diplômée ]                   [ bandeau IMPACT JEUNE + chiffres ]
[ ENTREPRISE GOULI-CO + 2 portraits ]
[ (Candidater) ]
```

---

### 5.3 L'édition en cours — `/edition/2026`

**Objectif** : donner le plan de l'édition, ses zones, ses prix et ses garants.

**Contenus** : chapô de l'édition et région à l'honneur (le Ghô en 2026) · zones · catégories · frise des étapes avec dates et état (passée / en cours / à venir) · prix et montants · parrain, mentor, jury · partenaires de l'édition par niveau · lieu et date de la cérémonie.

**Composants** : `StepTimeline` (version détaillée), `PrizeCard`, `PersonCard`, `PartnerGrid`, `ZoneBadge`, `CategoryBadge`.

**Appels à l'action** : selon la phase — *M'inscrire*, *Voter*, *Voir le palmarès*.

**États** : étape sans date → « Dates à venir » et non une date inventée · jury non publié → bloc masqué · aucune donnée de phase → repli sur le texte générique de l'édition.

> **Incohérences à arbitrer et visibles sur cette page** : durée de la qualification (2 mois selon la plaquette ; 6 semaines pour les diplômées et 8 pour les autodidactes selon le dossier partenaire) ; demi-finale de vente publique présente au dossier, absente de la plaquette. Tant que ce n'est pas tranché, la frise affiche « Durée à confirmer » et l'étape demi-finale reste désactivable d'un clic en back-office. `[À VALIDER]`

---

### 5.4 Finalistes / Candidates — `/edition/2026/finalistes`

**Objectif** : router le plus vite possible vers une fiche candidate.

**Contenus** : titre de phase · compte à rebours si votes ouverts · filtres zone et catégorie · grille de cartes candidates · compteur « 20 finalistes » · rappel « 1 vote par catégorie et par jour » · lien vers le règlement.

**Composants** : `FilterChips` (zone, catégorie), `CandidateCard`, `Countdown`, `RulesNote`.

**Carte candidate** : photo 4:5, prénom et nom, badge catégorie, badge zone, activité en une ligne, bouton **Voter** (ou *Voir la fiche* hors phase de vote). Pas de compteur de votes par défaut (voir D8).

**Appels à l'action** : *Voter* sur chaque carte (ouvre la modale sans quitter la page), *Voir la fiche*.

**États** : chargement (6 cartes squelettes) · aucun résultat de filtre (« Aucune finaliste dans cette zone » + bouton *Réinitialiser*) · votes fermés (bouton Voter remplacé par le badge « Votes clos ») · liste non publiée (« Les finalistes seront annoncées le [date] »).

```
MOBILE                                   ORDINATEUR
[ « LES 20 FINALISTES » ]                [ titre + compte à rebours à droite ]
[ compte à rebours compact ]             [ barre de filtres sur une ligne ]
[ (Toutes) (Abidjan) (Ghô) ]             [ grille 4 colonnes de cartes ]
[ (Autodidacte) (Diplômée) ]             [ … ]
[ ▭ photo  Sadia W.  [Autodidacte] ]     [ note de règlement en bas ]
[ Abidjan · Transport  ( Voter ) ]
[ … grille 2 colonnes ]
[ « 1 vote par catégorie et par jour » ]
```

---

### 5.5 Fiche candidate — `/vote/[slug]` *(page la plus critique du site)*

**Objectif** : obtenir un vote en moins de 30 secondes, puis un partage.

**URL** : `splendide…/vote/sadia-wongbe` — courte, lisible, partageable, stable dans le temps. Un paramètre `?src=` facultatif identifie la source du partage.

**Contenus visibles sans défiler** : photo, prénom et nom, badge catégorie, badge zone, activité, bouton **Voter**, vignette vidéo cliquable.
**Au défilement** : présentation en 4 à 6 lignes écrite par la candidate · lecteur vidéo (façade) · boutons de partage WhatsApp / Facebook / Copier le lien · rappel de la règle de vote et lien règlement · « Autres finalistes » (3 cartes) · pied de page réduit.

**Composants** : `CandidateHero`, `VoteButton` (états détaillés §10.6), `VideoFacade`, `ShareRow`, `OtherCandidates`, `RulesNote`, et la modale `VoteFlow` (§6.4).

**Appels à l'action** : **Voter** (principal, bouton plein rose, 56 px de haut, collant en bas d'écran au défilement) · *Partager sur WhatsApp* (secondaire, vert, après le vote il devient principal) · *Voir sa vidéo*.

**États** :

| État | Rendu |
| --- | --- |
| Votes ouverts, pas encore voté | Bouton « VOTER POUR SADIA », plein rose |
| Vote en cours | Bouton désactivé + indicateur de progression |
| Déjà voté aujourd'hui | Bouton inactif « Tu as déjà voté aujourd'hui » + « Reviens demain à 00 h 00 » + partage mis en avant |
| Votes pas encore ouverts | Badge « Les votes ouvrent le [date] » + *Être prévenu(e)* `[À VALIDER : collecte de numéros pour rappel ?]` |
| Votes clos | Badge « Votes clos » + lien vers les résultats |
| Candidate éliminée ou retirée | Fiche consultable, bouton remplacé par un bandeau neutre, pas de 404 (le lien circule encore) |
| Vidéo absente | Bloc remplacé par la photo et la présentation, aucun cadre vide |
| Hors ligne / échec réseau | Bandeau « Connexion perdue. Ton vote n'est pas encore enregistré. » + *Réessayer* |

**Budget** : voir §12.3, corrigé le 8 novembre 2026 après mesure. Deux exigences dures : **LCP ≤ 2,5 s en 3G** et **le vote fonctionne sans JavaScript** (le bouton Voter mène à une page de saisie si le script n'est pas chargé, et devient une modale quand il l'est).

```
MOBILE — tout l'essentiel au-dessus de la ligne de flottaison
[ ← logo                              ]
[ ▭ photo 4:5, voile bas               ]
[ «SADIA WONGBE»  [Autodidacte]        ]
[ Abidjan · Commerçante et transporteuse]
[ ( ❤ VOTER POUR SADIA )   56 px       ]
[ ▶ vignette vidéo « Regarde sa vente »]
——— ligne de flottaison ———
[ « Je vends… » présentation 5 lignes  ]
[ (WhatsApp) (Facebook) (Copier)       ]
[ « 1 vote par jour · Règlement »      ]
[ Autres finalistes ▸ 3 cartes         ]

ORDINATEUR
[ nav ]
[ ▭ photo 5 col. | 7 col. : nom, badges, activité, ( VOTER ), partage ]
[ ▶ lecteur vidéo 16:9 centré, 8 colonnes ]
[ présentation 8 colonnes ]
[ autres finalistes, 4 cartes ]
```

---

### 5.6 Palmarès — `/palmares`

**Objectif** : prouver que le concours paie réellement.

**Contenus** : sélecteur d'édition (2025, 2026…) · une carte par prix : intitulé, montant, lauréate, photo, catégorie, profil, chiffre d'affaires évalué si le consentement le permet · prix spéciaux · autres récompenses (prime de participation, bonne attitude, coup de cœur du digital, lots sponsors, mission ADN Consulting, offre d'emploi de la mentor) · total distribué · méthode de calcul du classement (lien).

**Composants** : `EditionSwitcher`, `PrizeWinnerCard`, `AwardList`, `MethodologyLink`.

**États** : édition en cours sans résultats → « Résultats le [date] » · chiffre d'affaires sans consentement → non affiché, jamais remplacé par un placeholder.

> Le brief précise que le chiffre d'affaires et le niveau d'études des lauréates sont publiés. Leur affichage est conditionné à un **consentement explicite enregistré par candidate** (§14). `[À VALIDER]`

---

### 5.7 Archives — `/archives` et `/edition/2025`

**Objectif** : capitaliser sur l'historique et nourrir le référencement.

**Contenus** : liste des éditions passées avec vignette, année, région à l'honneur, lauréates · page par édition : chiffres, finalistes, lauréates, galerie, partenaires, couverture média, vidéo rétrospective.

**Composants** : `EditionTile`, `StatCard`, `CandidateCard` (lecture seule), `Gallery`, `PartnerGrid`.

**États** : galerie vide → section masquée · édition sans finalistes saisies → afficher les lauréates seules.

---

### 5.8 Candidater — `/candidater`

**Objectif** : qu'une femme peu scolarisée comprenne en deux écrans si elle est éligible et comment s'inscrire.

**Contenus** : « Inscription gratuite » en évidence · vidéo explicative de 60 s `[À fournir]` · auto-test d'éligibilité en 3 questions (âge 20–40 ans, zone, niveau d'études) · les deux catégories en mots simples · ce qu'il faut préparer : vidéo de vente de 3 min maximum, pièce d'identité valide, acceptation des conditions · les étapes en images · ce qu'on y gagne (formations, visibilité, financements, prix) · date limite · bouton **M'inscrire sur WhatsApp** (lien `wa.me` avec message prérempli) · formulaire de préinscription si l'option est retenue.

**Composants** : `EligibilityWizard`, `CategoryCard`, `ChecklistCard`, `StepTimeline` (illustrée), `BenefitGrid`, `WhatsAppCta`, `PreRegistrationForm` *(V2 ou MVP selon arbitrage)*.

**Appels à l'action** : **M'inscrire sur WhatsApp** (principal, vert WhatsApp) · *Voir la vidéo* · *Poser une question* (WhatsApp).

**États** : inscriptions fermées → « Les inscriptions de l'édition 2027 ouvriront le [date] » + collecte facultative d'un numéro pour être prévenue `[À VALIDER]` · auto-test non concluant → message encourageant, pas un refus sec : « Cette année, l'édition concerne Abidjan et le Ghô. Laisse-nous ton numéro pour l'édition suivante. »

> **Incohérence** : la plaquette évoque « après votre inscription en ligne », le format décrit une inscription par vidéo WhatsApp. Deux parcours possibles ; le MVP implémente **WhatsApp seul** et réserve l'emplacement du formulaire. `[À VALIDER]`

---

### 5.9 Devenir partenaire — `/devenir-partenaire`

**Objectif** : obtenir une prise de contact qualifiée. C'est la seule page en registre sombre et vouvoyé.

**Contenus** : promesse en une phrase · chiffres 2025 (350 préinscriptions, 100 auditionnées, 5,5 M FCFA de CA en 25 jours, 4 M+ de femmes touchées, 3,5 M+ FCFA de récompenses, 7 M FCFA de financement Agence Emploi Jeunes pour 7 finalistes) · ce que le partenariat apporte (visibilité médias, RSE et autonomisation des femmes, activation terrain, test produit par des vendeuses) · les niveaux de partenariat : institutionnel, sponsor leader, sponsor d'épreuve, technique, média, personnalité · cas 2025 : ADN Consulting (offre Contrachap) et Flash Savon de Marseille (G2I) · logos des partenaires 2025 · couverture média (Life TV, Life Radio, AfrikMag, RTI, Educarrière) · **Télécharger le dossier de partenariat (PDF)** · formulaire · contacts directs.

**Composants** : `DarkHero`, `StatRow`, `ValuePropGrid`, `TierTable`, `CaseStudyCard`, `PartnerGrid`, `MediaStrip`, `DownloadCta`, `PartnerForm`.

**Formulaire** : organisation* · nom et fonction* · e-mail* · téléphone* (indicatif libre) · type de partenariat (liste) · budget indicatif (fourchettes, facultatif) · message · consentement de contact*. Envoi → notification e-mail et WhatsApp à l'équipe, enregistrement en base, accusé de réception automatique.

**États** : envoi en cours, succès (« Nous vous répondons sous 48 h ouvrées »), erreur de validation par champ, échec serveur avec repli « Écrivez-nous directement au +225 05 03 61 37 67 ».

> Les montants des formules de partenariat ne figurent pas dans les sources. La page affiche les **contreparties par niveau** sans prix, et le prix reste dans le PDF. `[À VALIDER]`

---

### 5.10 Médias & actualités — `/actualites`, `/presse`

**Objectif** : servir les journalistes sans mobiliser l'équipe.

**Contenus** : fil d'actualités (titre, date, image, extrait) · passages TV et radio · galerie photo et vidéo · kit presse : communiqué, logos, photos haute définition, chiffres, contacts presse.

**Composants** : `ArticleCard`, `PressKitList`, `Gallery`, `ContactPressBlock`.

**États** : aucune actualité → section masquée et page réduite au kit presse · kit presse incomplet → liste des éléments disponibles seulement.

---

### 5.11 Contact — `/contact`

**Contenus** : bouton WhatsApp principal (+225 05 03 61 37 67), second numéro (+225 01 71 79 14 75), bureaux Abidjan Yopougon (Ananeraie Antenne) et Gagnoa (Hévéa 3, carrefour Onybabré), réseaux sociaux, lien goulico.ci, formulaire court (nom, canal de réponse, message), orientation par motif (candidate / partenaire / presse / problème de vote).
Une entrée dédiée **« J'ai un problème pour voter »** renvoie vers une FAQ courte puis WhatsApp.

### 5.12 Pages légales — `/reglement-des-votes`, `/conditions-participation`, `/confidentialite`, `/mentions-legales`

Textes structurés avec sommaire ancré, date de mise à jour visible, version imprimable. Le **règlement des votes** doit être publié **avant** l'ouverture des votes et porter une date et un numéro de version figés (§6.7).

---

## 6. Système de vote

**Conclusion : le vote est vérifié par un code à usage unique envoyé sur WhatsApp, avec repli SMS ; une voix = un numéro vérifié, par catégorie et par jour ; chaque vote est journalisé de façon chaînée et le classement est gelé à la clôture.**

### 6.1 Identification du votant — comparaison et recommandation

| Option | Friction | Coût par vote | Résistance à la fraude | Accessibilité | Verdict |
| --- | --- | --- | --- | --- | --- |
| **OTP WhatsApp, repli SMS** | Moyenne : 2 écrans, 20–40 s | Faible sur WhatsApp, modéré sur SMS `[HYPOTHÈSE : à chiffrer, §12.6]` | **Bonne** : un numéro réel par vote, coût réel pour le fraudeur | **Excellente** : tout le public cible a un numéro, WhatsApp est le canal d'arrivée | **Retenue** |
| Connexion Google ou Facebook | Faible si déjà connecté, bloquante sinon | Nulle | Moyenne : comptes jetables gratuits et massifs | Partielle : exclut celles qui n'ont ni compte ni e-mail | Complément facultatif, pas une base |
| Aucune identification (cookie + captcha) | Nulle | Nulle | **Très faible** : navigation privée, VPN, fermes de clics | Totale | Écartée |
| SMS surtaxé entrant | — | — | Bonne | — | Écartée : le vote doit rester gratuit |

**Recommandation : OTP WhatsApp en canal primaire, SMS en repli automatique** si le message WhatsApp n'est pas livré en 20 secondes ou si le numéro n'est pas sur WhatsApp. Motifs : le public arrive déjà depuis WhatsApp, le coût unitaire d'un message d'authentification y est très inférieur à celui d'un SMS, et la livraison est traçable. Le repli SMS évite d'exclure les numéros sans WhatsApp.

Garde-fous indispensables :
- Plafond quotidien de codes envoyés, global et par IP, pour borner la facture et bloquer le pompage d'OTP.
- Code à 6 chiffres, validité 5 minutes, 3 tentatives maximum, nouvelle demande possible après 60 s.
- Un numéro vérifié ouvre une **session de 30 jours** (cookie signé) : les votes suivants ne redemandent pas de code. C'est la mesure qui fait le plus pour le taux de retour quotidien et pour la facture.
- Le numéro est stocké **haché (HMAC-SHA-256 avec sel serveur)** ; seuls les 4 derniers chiffres restent en clair pour le support (§14).

### 6.2 Règles paramétrables (par édition)

| Paramètre | Valeur recommandée | Statut |
| --- | --- | --- |
| Fréquence | **1 vote par numéro, par catégorie et par jour** (jour calendaire, fuseau Abidjan UTC+0) | `[À VALIDER]` — recommandé tel quel : relance le partage chaque jour sans transformer le vote en loterie |
| Périmètre géographique | **+225 autorisé sans restriction ; diaspora autorisée avec liste blanche d'indicatifs** (France, États-Unis, Canada, Italie, Espagne, Belgique, Allemagne, Royaume-Uni, Maroc, Burkina, Mali, Sénégal, Ghana) `[HYPOTHÈSE]` | `[À VALIDER]` — exclure la diaspora ferait perdre une base de soutien réelle ; l'ouvrir au monde entier rend la fraude trop simple |
| Quota diaspora | Aucun plafond en V1, suivi séparé des votes hors +225 dans le tableau de bord | `[À VALIDER]` |
| Affichage des compteurs | **Masqués par défaut** ; option « visibles », option « visibles jusqu'à J-1 puis masqués » | Recommandé : masqués |
| Fenêtre de vote | Date et heure d'ouverture et de clôture par édition, au fuseau d'Abidjan | — |
| Pondération finale | §6.6 | `[À VALIDER]` |
| Prix 100 % public | Activable (modèle « Coup de cœur du digital » 2025) | Recommandé : activé |
| Vote par catégorie ou global | **Par catégorie** : le votant dispose d'un vote dans Autodidacte et d'un vote dans Diplômée | `[À VALIDER]` |

### 6.3 Nombre de finalistes

Le brief relève l'ambiguïté : « les 10 meilleures » peut être 10 au total, par catégorie ou par zone, et l'affiche 2025 montre 10 finalistes quand les chiffres parlent de 9.
**Recommandation : 10 par catégorie, soit 20 finalistes au total**, ce qui donne un vote réellement disputé dans chacune des deux catégories et respecte la symétrie des deux prix d'un million. Le nombre est de toute façon un paramètre d'édition, saisissable par catégorie et par zone. `[À VALIDER]`

### 6.4 Parcours de vote — écrans

**Écran 0 — Fiche candidate.** Bouton « VOTER POUR SADIA ».

**Écran 1 — Numéro.** Modale montante, un seul champ.
> « Ton numéro WhatsApp » · `+225 [__ __ __ __ __]` · clavier numérique · « Gratuit. On t'envoie un code à 6 chiffres pour vérifier que tu es bien une personne. » · ( Recevoir mon code ) · lien « Pourquoi mon numéro ? » → encart confidentialité.

**Écran 2 — Code.** 6 cases, collage automatique, lecture automatique du presse-papiers si l'OS le permet.
> « Entre le code reçu sur WhatsApp » · compte à rebours « Nouveau code dans 0:47 » · lien « Je n'ai pas reçu le code » (apparaît à 30 s) → *Recevoir par SMS* / *Changer de numéro*.

**Écran 3 — Confirmation.** Pleine page, rose, animation courte de cœur ou de papillon (≤ 400 ms, désactivée si `prefers-reduced-motion`).
> « Merci ! Ton vote pour **Sadia** est enregistré. » · « Tu pourras voter de nouveau demain à partir de 00 h 00. » · ( Partager sur WhatsApp ) · ( Voir les autres finalistes ) · « Ton vote dans la catégorie Diplômée est encore disponible » si tel est le cas.

**Si session active** (numéro déjà vérifié dans les 30 jours) : l'écran 1 et l'écran 2 sautent. Un seul appui suffit — c'est le parcours de la majorité des votes à partir du deuxième jour.

### 6.5 Cas d'erreur et messages

| Cas | Comportement | Message |
| --- | --- | --- |
| Numéro mal formé | Validation à la saisie, bouton inactif | « Ce numéro ne semble pas complet. » |
| Indicatif hors liste | Blocage avant envoi du code (aucun coût) | « Les votes sont ouverts aux numéros de Côte d'Ivoire et de la diaspora. » |
| Code non reçu | À 30 s, proposer le SMS ; à 60 s, autoriser un nouvel envoi | « Pas reçu ? Essaie par SMS. » |
| Code faux | Compteur de tentatives, 3 maximum | « Ce code n'est pas le bon. Il te reste 2 essais. » |
| Code expiré | Nouveau code en un appui | « Ce code a expiré. On t'en envoie un nouveau. » |
| Déjà voté aujourd'hui dans la catégorie | Bouton inactif en amont, pas d'OTP consommé | « Tu as déjà voté pour une Autodidacte aujourd'hui. Reviens demain ! » |
| Votes fermés pendant le parcours | Interruption propre, aucun vote enregistré | « Les votes viennent de fermer. Merci d'avoir participé ! » |
| Réseau coupé après l'envoi du code | Idempotence : rejouer la validation ne crée pas deux votes | « Connexion perdue. Appuie de nouveau, ton vote ne sera pas compté deux fois. » |
| Trop de demandes depuis la même IP | Blocage temporaire | « Trop de demandes depuis cette connexion. Réessaie dans quelques minutes. » |
| Candidate retirée | Bouton remplacé | « Cette candidate ne participe plus à la finale. » |
| Service OTP indisponible | Bascule automatique sur le second fournisseur, puis file d'attente | « On rencontre un souci technique. Réessaie dans 2 minutes. » |

**Idempotence** : chaque demande d'OTP crée un jeton `vote_intent` (candidate, catégorie, numéro haché, horodatage). La validation du code consomme ce jeton une seule fois. Un double appui, un rechargement ou un retour réseau ne produisent jamais deux votes.

### 6.6 Calcul des résultats

Trois composantes par candidate, chacune normalisée entre 0 et 1 **à l'intérieur de sa catégorie** :

```
public_i = votes_i / max(votes de la catégorie)
jury_i   = moyenne des notes_i / note maximale possible
ca_i     = ca_i / max(ca de la catégorie)

score_i  = Wp · public_i + Wj · jury_i + Wc · ca_i      avec Wp + Wj + Wc = 1
```

La normalisation par le maximum de la catégorie (et non par la somme) évite qu'une candidate soit pénalisée par le nombre de concurrentes et rend le score lisible : la première d'une composante vaut 1.

**Pondération recommandée** `[À VALIDER]` :

| Composante | Poids recommandé | Motif |
| --- | --- | --- |
| Note du jury | **50 %** | C'est une compétition commerciale évaluée par des professionnels ; le jury protège le résultat de la seule popularité |
| Vote du public | **30 %** | Assez pour que la mobilisation change le classement, pas assez pour qu'elle le dicte |
| Chiffre d'affaires en compétition | **20 %** | Les lauréates 2025 sont présentées avec leur CA : les ventes réelles doivent peser |

**Prix 100 % public** : le « Coup de cœur du digital » revient à la candidate ayant le plus de votes vérifiés, toutes catégories confondues — c'est l'enjeu qui justifie la mobilisation auprès de la communauté, indépendamment du classement principal.

**Égalité** : départage par le jury, puis par le chiffre d'affaires, puis par la date du premier vote reçu. Règle écrite au règlement.

**Contrôle avant publication** : écran de calcul en back-office montrant pour chaque candidate les trois composantes, le score, le rang, et un indicateur d'écart entre le rang public et le rang jury. Publication manuelle, en deux temps (prévisualisation puis publication), avec signature de l'administrateur dans le journal.

### 6.7 Anti-fraude

**Principe : rendre la fraude coûteuse, visible et réversible.** Aucune mesure isolée ne suffit ; c'est l'empilement qui tient.

*Prévention*
- OTP obligatoire : un vote = un numéro joignable.
- Liste blanche d'indicatifs, blocage avant tout envoi payant.
- Détection des plages de numéros virtuels et des opérateurs non mobiles ; vérification de la plausibilité du préfixe ivoirien (opérateurs connus).
- Captcha invisible (Cloudflare Turnstile) sur la demande d'OTP, challenge visible seulement en cas de score faible.
- Limitation de débit par IP (demandes d'OTP et validations), par numéro, par candidate et globale.
- Empreinte d'appareil légère et sans donnée personnelle (user-agent, résolution, langue, fuseau) pour corréler les comportements.
- Plafond de votes par IP et par jour, plus élevé que la normale pour ne pas pénaliser les connexions partagées. `[À VALIDER : valeur]`

*Détection*
- Score d'anomalie par candidate calculé en continu : votes par heure comparés à sa propre moyenne, part d'une même IP ou d'un même ASN, part de numéros nouvellement créés, taux d'OTP demandés mais non validés, concentration temporelle (rafales à la seconde).
- Alerte dans le back-office au franchissement d'un seuil, avec le détail des votes concernés.
- Rapport quotidien automatique pendant la finale.

*Réaction et preuve*
- **Journal d'audit en ajout seul** : chaque vote, annulation, ouverture et clôture y est inscrit avec horodatage, acteur et empreinte. Chaque ligne contient le hachage de la précédente (chaînage SHA-256) ; toute modification rétroactive casse la chaîne et devient détectable.
- Annulation de votes par un modérateur, obligatoirement motivée, jamais une suppression : le vote est marqué invalidé et reste dans le journal.
- **Gel à la clôture** : capture immédiate des compteurs, calcul du hachage racine du journal, publication possible de ce hachage comme preuve d'intégrité.
- Export complet (CSV et JSON) pour contrôle externe.
- Règlement publié avant l'ouverture, méthode de calcul affichée à côté des résultats.

### 6.8 Projet de règlement des votes (à relire par un juriste)

1. **Objet** — Le vote du public de la finale digitale de Splendide Compétition, édition [année], organisée par ENTREPRISE GOULI-CO.
2. **Gratuité** — Le vote est gratuit. Seul le coût éventuel de la connexion internet reste à la charge du votant. Aucun SMS surtaxé n'est utilisé.
3. **Période** — Du [date, heure] au [date, heure], heure d'Abidjan.
4. **Qui peut voter** — Toute personne disposant d'un numéro de téléphone mobile joignable, dans la liste des pays autorisés publiée sur le site.
5. **Comment** — En validant un code à usage unique reçu sur WhatsApp ou par SMS, depuis la fiche d'une finaliste.
6. **Limite** — Un vote par numéro, par catégorie et par jour calendaire.
7. **Ce que le vote décide** — Le vote du public compte pour [Wp] % du classement de chaque catégorie. Le prix [Coup de cœur du digital] est attribué à 100 % par le vote du public.
8. **Fraude** — Tout vote obtenu par un numéro virtuel, un automate, un contournement des limites ou une incitation rémunérée peut être invalidé. L'organisateur peut invalider des votes jusqu'à la proclamation, avec motif consigné.
9. **Données** — Le numéro est utilisé uniquement pour vérifier l'unicité du vote. Il est conservé sous forme hachée pendant [durée] puis supprimé. Aucune utilisation commerciale, aucune cession.
10. **Résultats** — Gelés à la clôture, vérifiés puis proclamés le [date]. La méthode de calcul est publiée avec les résultats.
11. **Réclamation** — Par WhatsApp au +225 05 03 61 37 67 dans les 48 h suivant la proclamation.
12. **Acceptation** — Voter vaut acceptation du présent règlement, version [n°] du [date].

---

## 7. Espace jury

**Conclusion : dix vidéos à noter, une grille paramétrable, un brouillon, une validation irréversible, et aucune visibilité sur les autres.**

### 7.1 Accès

Compte créé par l'administrateur (nom, e-mail, téléphone, catégories affectées). Invitation par lien magique à usage unique (e-mail et WhatsApp), puis mot de passe ou code à chaque connexion `[HYPOTHÈSE : lien magique à chaque connexion, plus simple et plus sûr qu'un mot de passe oublié]`. Session courte, déconnexion automatique après 2 h d'inactivité. URL `/jury`, non indexée, non liée depuis la navigation principale.

### 7.2 Écrans

**A. Liste à noter.** En-tête : nom du juré, édition, date limite de notation, barre de progression « 4 / 10 notées ». Filtre par catégorie. Une ligne par finaliste : miniature, nom, catégorie, état (À noter / Brouillon / Validée), action.

**B. Fiche de notation.** Vidéo intégrée en haut (lecture possible plusieurs fois, position mémorisée). En dessous, un bloc par critère : intitulé, aide d'une ligne, échelle, champ de commentaire facultatif. Puis un commentaire global. Boutons : *Enregistrer le brouillon* (collant en bas) et *Valider définitivement* (actif seulement quand tous les critères sont renseignés). Navigation « Précédente / Suivante » sans perdre la saisie. Enregistrement automatique du brouillon toutes les 20 s et à chaque changement de champ.

**C. Confirmation de validation.** Modale : « Vos notes pour Sadia seront définitives. Vous ne pourrez plus les modifier. » ( Annuler ) ( Je valide ).

**D. Fin de notation.** « Vous avez noté les 10 finalistes. Merci. » Récapitulatif en lecture seule de ses propres notes, export PDF de sa grille.

### 7.3 Grille de critères proposée

Paramétrable par édition : intitulé, aide, poids, échelle. Proposition de départ, sur 20 points `[À VALIDER]` :

| Critère | Poids | Ce qu'on observe |
| --- | --- | --- |
| Présentation du produit | 4 | Le produit est montré, décrit, son usage est clair |
| Argumentaire commercial | 5 | Bénéfices, prix, objections anticipées |
| Force de persuasion | 4 | Conviction, posture, regard, énergie |
| Créativité de la vidéo | 3 | Idée, mise en scène, originalité avec peu de moyens |
| Appel à l'action | 2 | On sait quoi faire pour acheter |
| Qualité de l'expression | 2 | Clarté du propos, maîtrise du temps imparti |

Le total pondéré est ramené à 1 dans le calcul final (§6.6). Les coefficients et le nombre de critères sont modifiables tant que la notation n'a pas commencé ; après, ils sont verrouillés pour l'édition.

### 7.4 Cycle et contrôle

`brouillon → validée → verrouillée à la clôture`. Après la clôture de la notation, plus aucune écriture, même par l'administrateur ; une correction exceptionnelle passe par une annulation motivée inscrite au journal.
Cloisonnement : un juré ne voit ni les votes du public, ni les notes des autres, ni le classement. L'administrateur voit, par candidate, la moyenne, l'**écart-type** et les notes individuelles anonymisées, afin de repérer une note aberrante ; il ne peut pas modifier une note.
Relances automatiques à J-3 et J-1 de la date limite, par e-mail et WhatsApp.

---

## 8. Back-office

**Conclusion : un outil métier en français, pensé pour une équipe non technique, où l'ouverture et la clôture des votes tiennent en un interrupteur et où toute action sensible laisse une trace nominative.**

### 8.1 Rôles et droits

| Capacité | Super-admin | Éditeur de contenus | Modérateur des votes | Juré |
| --- | --- | --- | --- | --- |
| Créer et configurer une édition | ✅ | — | — | — |
| Changer la phase, ouvrir/fermer les votes | ✅ | — | — | — |
| Gérer les candidates et leurs médias | ✅ | ✅ | — | — |
| Saisir le chiffre d'affaires en compétition | ✅ | — | — | — |
| Voir le tableau de bord des votes | ✅ | lecture | ✅ | — |
| Annuler des votes (motivé) | ✅ | — | ✅ | — |
| Gérer les comptes jury | ✅ | — | — | — |
| Calculer et publier les résultats | ✅ | — | — | — |
| Pages, actualités, galeries, partenaires | ✅ | ✅ | — | — |
| Lire les demandes reçues | ✅ | ✅ | — | — |
| Consulter le journal d'audit | ✅ | — | lecture partielle | — |
| Noter les finalistes | — | — | — | ✅ |

Authentification à deux facteurs obligatoire pour super-admin et modérateur.

### 8.2 Écrans

Les écrans 2 à 6 — éditions, candidates, votes, jury, résultats — forment un seul groupe, **Compétition**, parcouru par onglets : ce sont les cinq écrans d'une même édition, et l'équipe passe de l'un à l'autre en soirée de finale. L'écran 7 (partenaires) est fait ; les écrans 8 à 10 restent à construire, et le 11 forme le groupe **Paramètres**.

1. **Tableau de bord.** Phase en cours, interrupteur des votes avec garde-fou, votes du jour et total, votants uniques, courbe par heure, top 5 par catégorie, alertes d'anomalie, avancement de la notation, demandes non traitées.
2. **Éditions.** Liste, duplication d'une édition (le gain de temps principal d'une année sur l'autre), formulaire : année, libellé, phases et dates, zones, région à l'honneur, catégories, prix, règles de vote, pondérations, critères jury, textes de phase. Validation de cohérence avant activation (dates ordonnées, somme des poids = 1, au moins une zone et une catégorie).
3. **Candidates.** Recherche, filtres zone / catégorie / statut. Fiche : identité, contact, profil durable, participations par édition, statut, photo, vidéo (URL YouTube ou identifiant), présentation, chiffre d'affaires en compétition, consentements cochés, pièce d'identité (stockage privé, jamais exposée). Actions groupées : promouvoir au statut finaliste, publier, retirer.
4. **Votes.** Tableau en direct, filtres, export. Fiche d'un vote : horodatage, candidate, catégorie, source du lien, pays, état. Annulation unitaire ou par lot, motif obligatoire choisi dans une liste + commentaire libre. Vue « anomalies » : groupes de votes suspects avec leur raison.
5. **Jury.** Comptes, affectations par catégorie, avancement par juré, relance manuelle, clôture de la notation. Vue des écarts-types par candidate.
6. **Résultats.** Écran de calcul (composantes, score, rang), comparaison rang public / rang jury, prévisualisation de la page publique, publication, gel, export.
7. **Partenaires.** **Une seule liste**, la même sur tout le site : fiche (nom, type, lien, description), logo téléversé (JPEG/PNG/WebP, reconnu aux premiers octets, pas de SVG) ou déposé dans `public/`, rôle affiché (« Parrain ») et ordre d'affichage. Pas de rattachement par édition : toute modification se voit partout. Supprimer retire du site entier. Le pied de page n'affiche que les institutionnels.
8. **Contenus.** Pages éditoriales à blocs, actualités, galeries, kit presse, textes de phase, FAQ de vote.
9. **Demandes.** Partenariats et préinscriptions reçues, état (nouveau / en cours / traité), export, assignation.
10. **Journal d'audit.** Recherche par acteur, type d'action, période ; vérification de la chaîne de hachage en un clic ; export signé.
11. **Paramètres.** Trois onglets, chacun occupant toute la largeur de la zone de travail.
    *Utilisateurs* : la liste des comptes — nom, adresse, rôle, second facteur, dernière connexion, état d'accès. Le rôle se change sur place ; **Modifier** ouvre la fiche du compte (identité, rôle, réinitialisation du mot de passe, coupure ou rétablissement d'accès) ; **Supprimer** ouvre une confirmation. Création d'un compte en bas de la liste. Le mot de passe provisoire part par courriel et ne s'affiche jamais à l'écran de celui qui déclenche la réinitialisation.
    *Mon profil* : son nom, son adresse, et sa photo — téléversée en JPEG, PNG ou WebP jusqu'à 2 Mo, reconnue à ses premiers octets et non à son extension, affichée dans le back-office seulement. Le site public ne montre jamais la photo d'un membre de l'équipe.
    *Sécurité* : son mot de passe et son second facteur — que personne d'autre ne peut poser à sa place —, puis les garde-fous encore désactivés, les comptes sensibles sans second facteur, l'état de la chaîne d'audit avec vérification à la demande, et les règles en vigueur.
    **Garde-fous.** Personne ne change son propre rôle, ne coupe son propre accès, ni ne supprime son propre compte ; le dernier super-admin actif est protégé ; couper un accès prend effet immédiatement, même sur une session déjà ouverte. La suppression exige la saisie du mot `SUPPRIMER` et reste l'exception : aucune clé étrangère ne relie les écritures d'un compte à son identifiant, donc l'écran annonce d'abord combien de consentements, de votes invalidés, d'anomalies traitées et de résultats publiés resteront sans auteur, et propose la coupure d'accès, qui ne perd rien. Le journal d'audit enregistre nom, adresse et rôle **avant** la suppression, pour que la trace reste lisible.

### 8.3 Règles d'ergonomie

Vocabulaire du concours, jamais de jargon technique. Confirmation écrite pour les actions irréversibles (clôture, publication, annulation de lot) : saisir le mot `CLOTURER` plutôt qu'un simple « OK ». Aucune suppression définitive de donnée métier : archivage. Chaque écran de liste exporte en CSV. Le back-office est utilisable sur tablette pour le suivi en soirée de finale.

---

## 9. Modèle de données

**Conclusion : la candidate est une personne durable, sa participation est annuelle, et tout ce qui varie d'une édition à l'autre est une ligne de configuration, jamais du code.**

Détail des entités, champs, types, contraintes et index : **`docs/data-model.md`**.

Structure en une phrase : `Edition` porte ses `Zone`, `Categorie`, `Phase`, `Prix`, `CritereJury`, `ReglesDeVote` et ses `PartenaireEdition` ; une `Candidate` (profil durable) possède une `Participation` par édition (zone, catégorie, statut, chiffre d'affaires, médias, consentements) ; un `Votant` (numéro haché vérifié) émet des `Vote` rattachés à une participation ; un `Jure` dépose des `Note` par critère et par participation ; `Resultat` fige le calcul d'un `Prix` à la clôture ; `JournalAudit` enregistre tout en ajout seul.

---

## 10. Design system

**Conclusion : l'identité existe, on la met en système — un rose signature contrasté correctement, un bleu nuit pour les partenaires, des titres en capitales condensées, et une sobriété assumée qui éloigne les codes du concours de miss.**

> Les sources graphiques étant absentes, **toutes les valeurs de cette section sont à vérifier sur les fichiers d'origine**. Les hex ci-dessous sont construits à partir des descriptions du brief. `[HYPOTHÈSE]`

### 10.1 Couleurs et contrastes

| Jeton | Hex `[HYPOTHÈSE]` | Usage | Contraste |
| --- | --- | --- | --- |
| `rose-500` | `#E6007E` | Couleur signature : fonds de bouton, accents, aplats | **4,50:1 sur blanc** — limite AA pour le texte normal, suffisant pour le texte ≥ 24 px et les boutons |
| `rose-600` | `#C20068` | **Texte rose sur blanc**, liens, survol de bouton | **6,0:1 sur blanc** — AA confortable |
| `rose-300` | `#FF4DA6` | Rose sur fond sombre : texte, accents | **5,8:1 sur `nuit-900`** — AA |
| `nuit-900` | `#0B1A22` | Fond des pages et blocs partenaires | Blanc dessus : **17,7:1** |
| `nuit-700` | `#152A35` | Cartes sur fond sombre | — |
| `noir` | `#111111` | Texte principal sur blanc | 18,1:1 |
| `gris-600` | `#5B6B73` | Texte secondaire | 4,8:1 sur blanc |
| `gris-200` | `#E6EAEC` | Bordures, séparateurs | — |
| `blanc` | `#FFFFFF` | Fond principal du site public | — |
| `vert-wa` | `#25D366` | Boutons WhatsApp uniquement | Texte noir dessus |
| `succes` | `#0E7C4A` | Confirmations | 4,9:1 sur blanc |
| `alerte` | `#B3261E` | Erreurs | 6,3:1 sur blanc |

Règles : **jamais de texte normal en `rose-500` sur blanc** (utiliser `rose-600`) ; jamais de `rose-500` sur `nuit-900` pour du texte (3,9:1, utiliser `rose-300`) ; le bouton Voter est `rose-500` avec texte blanc en ≥ 18 px gras, ce qui satisfait AA pour le texte large. Les ratios sont à recalculer dès que les hex exacts sont extraits des logos.

### 10.2 Typographie

| Rôle | Police recommandée `[HYPOTHÈSE]` | Poids | Observation |
| --- | --- | --- | --- |
| Titres display, capitales condensées | **Anton** | 400 (une seule graisse) | Rend l'effet « Anton / Bebas » décrit, un seul fichier, ~30 Ko en WOFF2 |
| Textes, interface, chiffres | **Inter** (variable, sous-ensemble latin) | 400 / 600 / 700 | Sans-serif géométrique très lisible sur petits écrans |
| Script | **Aucune police web** | — | Le script reste dans le logo, en image vectorielle |

Chargement : 2 fichiers WOFF2 maximum, `font-display: swap`, sous-ensemble latin étendu (français), préchargement de la seule police utilisée dans le LCP. Repli système : `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.

Échelle (mobile → ordinateur) :

| Jeton | Taille | Interligne | Usage |
| --- | --- | --- | --- |
| `display-xl` | 36 → 64 px | 1,0 | Accroche d'accueil, capitales, Anton |
| `display-l` | 28 → 44 px | 1,05 | Titres de section |
| `titre-m` | 22 → 28 px | 1,2 | Nom de candidate |
| `corps-l` | 18 px | 1,55 | Texte des pages candidates, lisibilité prioritaire |
| `corps-m` | 16 px | 1,55 | Texte courant |
| `petit` | 14 px | 1,45 | Légendes, mentions |
| `micro` | 12 px | 1,4 | Mentions légales uniquement |

Jamais de texte courant sous 16 px sur le site public. Les pages destinées aux candidates utilisent `corps-l`.

### 10.3 Grille et espacements

Mobile d'abord : une colonne, marges latérales de 16 px, largeur de référence 360 px. Points de rupture : 480, 768, 1024, 1280. Grille de 12 colonnes à partir de 1024 px, gouttière 24 px, largeur de contenu maximale 1200 px, texte long limité à 720 px.
Échelle d'espacement de base 4 px : 4, 8, 12, 16, 24, 32, 48, 64, 96. Rayons : 8 px (champs, cartes), 12 px (modales), 999 px (badges et boutons pleins). Ombres : une seule, discrète, réservée aux cartes et modales.

### 10.4 Iconographie

Jeu d'icônes à trait de 2 px, coins arrondis, taille 24 px (32 px sur les pages candidates), **toujours accompagnées d'un mot** — une icône seule n'est pas comprise par une partie du public. Jeu libre recommandé : Lucide `[HYPOTHÈSE]`. Icônes nécessaires : vote (cœur ou coche), WhatsApp, Facebook, lien, lecture vidéo, calendrier, lieu, diplôme, boutique, trophée, horloge, partage, téléchargement, téléphone.
**Interdits visuels** : couronne, sceptre, podium glamour, paillettes, silhouette en robe de soirée, tout code de concours de miss.

### 10.5 Photographie et images

Hiérarchie : photos réelles des candidates et des éditions avant tout — t-shirts roses, toges noires à écharpe rose, chèques géants, ventes sur le terrain, plateaux TV. Aucune banque d'images pour représenter des candidates.
Cadrages : portrait 4:5 pour les cartes et fiches, 16:9 pour les bandeaux, 1:1 pour les galeries. Traitement : lumière chaude, contraste moyen, pas de filtre coloré fort ; un voile sombre dégradé en bas des bandeaux garantit la lisibilité du texte.
Technique : AVIF avec repli WebP, `srcset` à 360 / 720 / 1080 px, `width` et `height` déclarés pour éviter les sauts de mise en page, chargement différé sauf l'image du bandeau, `fetchpriority="high"` sur le LCP.

### 10.6 Composants et états

| Composant | Variantes | États |
| --- | --- | --- |
| `VoteButton` | principal, carte, collant | repos · survol · appui · chargement (libellé remplacé par un indicateur) · désactivé « Déjà voté » · fermé « Votes clos » · succès (coche, 1,5 s) |
| `CandidateCard` | grille, suggestion | normal · survol · squelette · retirée (grisée) |
| `Countdown` | large (bandeau), compact (barre) | actif · dernière heure (rose clignotant lent) · expiré (bascule sur « Votes clos ») |
| `CategoryBadge` / `ZoneBadge` | plein, contour | — |
| `StatCard` | clair, sombre | avec et sans source citée |
| `PartnerCard` | logo seul, logo + niveau | — |
| `StepTimeline` | verticale (mobile), horizontale | étape passée · en cours (rose) · à venir (gris) · date inconnue |
| `VideoFacade` | 16:9, 9:16 | vignette + bouton · chargement de l'iframe · vidéo indisponible |
| `ShareRow` | WhatsApp, Facebook, copier | repos · « Lien copié ! » (1,5 s) |
| `OtpInput` | 6 cases | vide · saisie · erreur (secousse 200 ms) · validé |
| `Modal` | montante (mobile), centrée | ouverture 200 ms, fermeture 150 ms |
| `FormField` | texte, téléphone, liste, zone de texte | repos · focus · erreur avec message sous le champ · désactivé |
| `Banner` | info, succès, alerte, hors ligne | — |
| `EmptyState` | avec illustration ou icône | message + action |

Zone tactile minimale 44 × 44 px, 48 px sur les pages candidates. Focus visible systématique (contour 2 px `rose-600`, décalé de 2 px). Tous les états interactifs doivent être atteignables au clavier.

### 10.7 Animations

Discrètes et courtes : 150–250 ms, courbe `ease-out`. Trois animations seulement : apparition des modales, confirmation de vote (cœur ou papillon, ≤ 400 ms), battement lent du compte à rebours dans la dernière heure. Respect strict de `prefers-reduced-motion: reduce` (tout est désactivé). Aucune animation au défilement sur la fiche candidate : elle coûte du temps d'affichage.

### 10.8 Deux registres

| | Grand public et candidates | Partenaires et institutions |
| --- | --- | --- |
| Fond | Blanc, aplats roses | `nuit-900`, cartes `nuit-700` |
| Ton | Tutoiement, phrases courtes, émotion, fierté | Vouvoiement, chiffres sourcés, sobriété |
| Typographie | Display large, `corps-l` | Display mesuré, `corps-m`, plus de tableaux |
| Images | Portraits, terrain, émotion | Scènes officielles, logos, remise de chèques |
| Appels à l'action | « Voter », « M'inscrire » | « Télécharger le dossier », « Nous contacter » |

Les pages concernées par le registre sombre : *Devenir partenaire*, kit presse, et les blocs « chiffres » insérés ailleurs.

---

## 11. Contenus et microcopie

**Conclusion : le site ne peut pas être livré sans une collecte de contenus menée en parallèle du développement ; c'est le premier risque de retard.**

### 11.1 Inventaire des contenus à fournir par ENTREPRISE GOULI-CO

| # | Contenu | Format | Priorité | Responsable |
| --- | --- | --- | --- | --- |
| 1 | Logos Splendide (dont déclinaison 2026) et ENTREPRISE GOULI-CO | SVG ou AI | **MVP** | ENTREPRISE GOULI-CO |
| 2 | Charte : hex exacts, noms des polices | PDF ou fichiers sources | **MVP** | ENTREPRISE GOULI-CO |
| 3 | Photo + vidéo + présentation (5 lignes) de chaque finaliste | JPG ≥ 1200 px, URL YouTube, texte | **MVP** | Équipe + candidates |
| 4 | Consentements signés des finalistes (nom, photo, vidéo, niveau d'études, CA) | PDF scannés | **MVP** | Juridique |
| 5 | Calendrier 2026 daté (phases, finale, cérémonie) | Tableau | **MVP** | Direction |
| 6 | Prix et montants 2026 | Tableau | **MVP** | Direction |
| 7 | Jury 2026 : nom, fonction, photo | — | MVP | Direction |
| 8 | Dossier de partenariat 2026 | PDF ≤ 5 Mo | **MVP** | Commercial |
| 9 | Logos des partenaires | **Reçu le 8 novembre 2026** : planche de 13 logos, découpée et intégrée. Reste à obtenir les **fichiers vectoriels** de chaque partenaire : les versions actuelles viennent d'une capture de 1042 px de large, soit environ 100 px par logo. | MVP | Commercial |
| 10 | Textes légaux : conditions de participation, confidentialité, mentions | Word | **MVP** | Juriste |
| 11 | Règlement des votes validé | Word | **MVP** | Juriste |
| 12 | Photos 2025 (20 à 30 sélectionnées) | JPG haute définition | MVP | Communication |
| 12 ter | **Portrait détouré pour le bandeau d'accueil** — reçu le 8 novembre 2026, intégré. En prévoir un par édition, sur fond uni pour le détourage. | PNG détouré ≥ 1200 px de haut | Fait | Communication |
| 12 bis | **Photo de bandeau par page secondaire** (8 photos) : concept, édition, palmarès, archives, contact, candidater, partenaires, médias. Le descriptif attendu s'affiche sur chaque bandeau en développement. | JPG ≥ 2400 px de large, cadrage 16:7 | MVP | Communication |
| 13 | Vidéo explicative « Comment s'inscrire » (60 s) | MP4 ou YouTube | V2 | Communication |
| 14 | Communiqué de presse et kit presse | PDF + ZIP | V2 | Communication |
| 15 | Source et méthode du chiffre « 4 M+ femmes touchées » | Note | **Avant publication** | Direction |
| 16 | Articles de presse 2025 (liens) | Liste | V2 | Communication |

### 11.2 Microcopie du vote (texte définitif proposé)

| Emplacement | Texte |
| --- | --- |
| Bouton fiche | `VOTER POUR {PRÉNOM}` |
| Modale, titre | `Ton numéro WhatsApp` |
| Modale, aide | `Gratuit. On t'envoie un code à 6 chiffres pour vérifier que tu es bien une personne.` |
| Bouton | `Recevoir mon code` |
| Écran code, titre | `Entre le code reçu` |
| Lien | `Je n'ai pas reçu le code` |
| Options | `Recevoir par SMS` · `Changer de numéro` |
| Confirmation | `Merci ! Ton vote pour {Prénom} est enregistré.` |
| Rappel | `Tu pourras voter de nouveau demain à partir de 00 h 00.` |
| Partage | `Partager sur WhatsApp` |
| Message WhatsApp prérempli | `Je viens de voter pour {Prénom} à Splendide Compétition. Vote aussi, c'est gratuit : {lien}` |
| Déjà voté | `Tu as déjà voté pour une {Catégorie} aujourd'hui. Reviens demain !` |
| Votes fermés | `Les votes sont clos. Merci d'avoir participé !` |
| Pas encore ouverts | `Les votes ouvrent le {date}.` |
| Hors ligne | `Connexion perdue. Ton vote n'est pas encore enregistré.` |
| Erreur générique | `On rencontre un souci technique. Réessaie dans 2 minutes.` |
| Confidentialité (encart) | `Ton numéro sert uniquement à vérifier ton vote. Il n'est jamais publié ni revendu.` |

### 11.3 Microcopie candidates et partenaires

Candidates (tutoiement) : `Inscris-toi, c'est gratuit` · `Tu as entre 20 et 40 ans ?` · `Prépare une vidéo de 3 minutes où tu vends un produit` · `Munis-toi d'une pièce d'identité valide` · `Pas besoin de diplôme : il y a une catégorie pour toi`.
Partenaires (vouvoiement) : `Associez votre marque à la première compétition commerciale féminine de Côte d'Ivoire` · `Téléchargez le dossier de partenariat` · `Nous vous répondons sous 48 h ouvrées`.
Jury (vouvoiement) : `Notez chaque finaliste selon les six critères` · `Après validation, vos notes sont définitives`.

### 11.4 Règles rédactionnelles

Phrases de 12 mots maximum sur les pages candidates et de vote. Une idée par paragraphe. Montants écrits en entier avec espaces insécables : `1 000 000 FCFA`. Dates en clair : `samedi 12 décembre`. Pas d'anglicisme sur le site public. Chaque chiffre affiché porte son année et, pour les chiffres sensibles, sa source.
**Coquille à corriger** : « COMPETTITION COMMERCIALE FEMININE » apparaît sur la plaquette et le logo 2026. Le site écrit « COMPÉTITION COMMERCIALE FÉMININE », accents inclus, et les fichiers fournis doivent être corrigés avant intégration.
**Positionnement** : la demande parle de « compétition d'entrepreneuriat », les supports de « compétition commerciale féminine ». Recommandation : retenir **« la compétition commerciale féminine »** comme libellé principal (c'est ce que le concours est réellement, et cela sert la distinction avec un concours de beauté) et réserver « autonomisation économique » au registre institutionnel. `[À VALIDER]`

---

## 12. Exigences techniques

**Conclusion : un site rendu statiquement et servi par un CDN, avec une seule route dynamique protégée — celle du vote. C'est ce qui permet d'encaisser un pic viral sans mettre la base à genoux.**

### 12.1 Stack recommandée

| Brique | Choix recommandé | Justification | Alternative écartée |
| --- | --- | --- | --- |
| Cadre web | **Next.js (App Router)** en TypeScript | Rendu statique des pages publiques + routes serveur pour le vote dans un seul projet ; génération d'images d'aperçu social intégrée | Site statique pur : ne gère pas le vote ; WordPress : trop lourd pour le budget de performance |
| Hébergement | **Vercel** | Déploiement sans administration système, régions proches, fonctions serverless, montée en charge automatique | Serveur mutualisé local : indisponible au pic |
| Base de données | **PostgreSQL managé** (Supabase ou Neon) | Compteurs transactionnels, contraintes d'unicité fortes, export SQL simple | Base NoSQL : l'unicité du vote est un problème relationnel |
| Cache / files / limitation de débit | **Redis managé** (Upstash) | Limitation de débit et compteurs chauds sans toucher Postgres à chaque vote | Limitation en base : point de contention au pic |
| CDN, WAF, captcha | **Cloudflare** (proxy + Turnstile) | Cache des pages publiques, protection contre les rafales, captcha invisible gratuit | — |
| OTP WhatsApp | **WhatsApp Business Cloud API**, modèle d'authentification | Canal d'arrivée du public, coût unitaire bas, accusés de livraison | — |
| OTP SMS (repli) | **Agrégateur avec routes locales CI** (opérateurs ivoiriens) + un international en secours | Délivrabilité réelle sur les réseaux ivoiriens | Fournisseur international seul : taux d'échec |
| Stockage des médias | Stockage objet du fournisseur de base + CDN ; **pièces d'identité dans un espace privé chiffré** | Séparation stricte public / sensible | — |
| Vidéos | **YouTube** (non répertoriée ou publique) via façade cliquable | Zéro bande passante, lecture adaptative sur réseau faible, pas de pic de coût | Hébergement propre : coûteux et fragile ; Facebook/TikTok : lecteurs lourds et bloqués par certains navigateurs |
| E-mails transactionnels | Resend ou équivalent | Invitations jury, accusés de réception | — |
| Analytics | **Plausible** ou équivalent sans cookie | Conforme, léger (< 2 Ko) | Google Analytics : lourd et invasif |
| Supervision | Sentry + surveillance de disponibilité + alertes WhatsApp pendant la finale | Détection immédiate pendant la fenêtre critique | — |
| Back-office | **Développé sur mesure** dans le même projet Next.js | Vocabulaire métier, français, aucun écran inutile | CMS généraliste : écrans incompréhensibles pour l'équipe |

`[HYPOTHÈSE]` Ce choix suppose que l'équipe accepte des services managés hébergés hors de Côte d'Ivoire. Si une contrainte de localisation des données existe, elle change la base et l'hébergement. `[À VALIDER]`

### 12.2 Architecture du vote

```
Navigateur ──► Cloudflare (cache, Turnstile, limitation) ──► Route /api/vote/otp  ──► Redis (quota, code) ──► WhatsApp/SMS
                                                       └──► Route /api/vote/confirm ──► Postgres (transaction)
Pages publiques : rendues statiquement, revalidées (ISR) toutes les 60 s, servies par le CDN
Compteurs       : incrémentés dans Redis, consolidés en Postgres toutes les 10 s (le vote lui-même est écrit en base immédiatement)
```

Le vote est écrit en base dans une transaction unique portant une **contrainte d'unicité `(votant, catégorie, jour, édition)`** : c'est la base de données, et non le code applicatif, qui garantit la règle. Les compteurs d'affichage passent par Redis pour ne pas transformer chaque lecture en requête SQL.

### 12.3 Performance

> **Correction du 8 novembre 2026.** Le plafond annoncé plus haut dans les premières versions de ce brief — 180 Ko hors vidéo dont 100 Ko de JavaScript — **n'est pas atteignable avec Next.js**. Mesure faite sur le projet réel (Next 15.5.29, React 19.1, page sans aucun code applicatif) : le socle du cadre pèse **102 Ko gzip** à lui seul. Le budget ci-dessous est donc recalé sur la réalité mesurée, et la garantie d'accessibilité est déplacée là où elle compte vraiment : **le vote fonctionne sans JavaScript**. Si le chiffre de 180 Ko doit être tenu au pied de la lettre, il faut sortir la fiche candidate de React (HTML rendu à la main et environ 4 Ko de JavaScript écrit à la main) — c'est faisable, cela coûte environ 3 jours et prive cette page des composants du reste du site. `[À VALIDER]`

| Cible — octets transférés (gzip) | Fiche candidate | Autres pages publiques |
| --- | --- | --- |
| HTML | ≤ 25 Ko | ≤ 40 Ko |
| CSS | ≤ 20 Ko | ≤ 30 Ko |
| JavaScript, socle du cadre compris | **≤ 125 Ko** (dont 102 Ko mesurés pour React + Next) | ≤ 160 Ko |
| Polices, mises en cache après la première page | ≤ 50 Ko | ≤ 50 Ko |
| Image du bandeau | ≤ 45 Ko | ≤ 60 Ko |
| **Total première visite** | **≤ 265 Ko** | ≤ 340 Ko |
| **Visites suivantes** (polices, CSS et JS en cache) | **≤ 95 Ko** | — |
| **LCP p75, 3G, Android milieu de gamme** | **≤ 2,5 s** | ≤ 3,0 s |
| INP | ≤ 200 ms | ≤ 200 ms |
| CLS | ≤ 0,05 | ≤ 0,1 |
| Requêtes avant premier rendu | ≤ 6 | ≤ 10 |
| **Le vote fonctionne sans JavaScript** | **exigence dure** | — |

Le JavaScript n'est pas sur le chemin du LCP : il est différé et n'empêche ni l'affichage de la photo, ni la lecture du nom, ni le clic sur Voter — qui est un lien vers une page de saisie tant que le script n'est pas là. C'est ce qui rend la cible de 2,5 s tenable malgré les 102 Ko de socle.

Moyens : rendu statique, aucune police bloquante, image du bandeau en AVIF dimensionnée, pas de lecture automatique des vidéos, pas de carrousel automatique, pas de bibliothèque d'animation, pas de widget tiers sur la fiche candidate, mesure terrain réelle (Web Vitals) remontée à l'analytics. Un budget de performance est vérifié en intégration continue : tout dépassement bloque la mise en production.

### 12.4 Sécurité

En-têtes : CSP stricte (sources autorisées : soi-même, YouTube, Cloudflare, analytics), HSTS, `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` minimale.
Sessions signées et chiffrées, cookies `HttpOnly` `Secure` `SameSite=Lax`. Protection CSRF sur toutes les écritures. Validation de schéma de chaque entrée côté serveur. Journalisation des accès au back-office. Deux facteurs pour les rôles sensibles. Secrets en variables d'environnement, jamais dans le dépôt. Sauvegardes de la base toutes les heures pendant la fenêtre de vote, restauration testée **avant** la finale. Accès à la base restreint par liste d'adresses. Revue de sécurité et test de charge planifiés deux semaines avant l'ouverture des votes.

### 12.5 Montée en charge

Hypothèse de pic à dimensionner : la diffusion WhatsApp est en rafale, pas linéaire. Scénario de référence `[HYPOTHÈSE]` : 15 000 votants sur la finale, 60 % des votes concentrés sur 3 soirées, pointe à **30 votes/seconde** et **300 affichages de fiche/seconde**.
Dispositions : pages publiques servies depuis le cache CDN (coût serveur nul à la lecture) ; écriture du vote isolée dans une fonction courte ; limitation de débit en amont pour protéger la base ; file d'attente pour l'envoi des OTP afin d'absorber les rafales sans dépasser les quotas du fournisseur ; **mode dégradé** activable d'un interrupteur : compteurs figés, suggestions désactivées, seuls la fiche et le vote restent actifs. Test de charge obligatoire sur le parcours complet avant ouverture.

### 12.6 Coûts récurrents

Les prix unitaires des fournisseurs ne figurent pas dans les sources et varient selon le pays et le volume : **ils doivent être obtenus par devis**, pas estimés ici. Le tableau ci-dessous donne la structure de coût et les postes à chiffrer. `[À VALIDER : devis à obtenir]`

| Poste | Modèle de coût | À demander au fournisseur |
| --- | --- | --- |
| Hébergement + fonctions | Forfait mensuel par équipe | Forfait et dépassements de bande passante |
| Base PostgreSQL | Forfait + stockage | Forfait, sauvegardes, limite de connexions |
| Redis | Forfait ou par requête | Nombre de requêtes inclus |
| CDN, WAF, captcha | Souvent gratuit à ce volume | Confirmer le palier |
| **OTP WhatsApp** | **Prix unitaire × nombre de codes envoyés** | Prix du message d'authentification à destination de la Côte d'Ivoire, remises par volume |
| **OTP SMS (repli)** | **Prix unitaire × codes de repli** | Prix par SMS vers Orange, MTN, Moov CI |
| Domaine + e-mails | Annuel | — |
| Analytics, supervision | Forfait | — |

**Formule à remplir pour le poste dominant :**

```
codes envoyés ≈ votants uniques × (1 + taux de nouvelle demande) × (1 / taux de réussite du 1er envoi)
coût OTP ≈ codes WhatsApp × prix_WA + codes SMS × prix_SMS
```

Avec la session de 30 jours (§6.1), un votant ne reçoit un code **qu'une fois**, quel que soit le nombre de jours où il revient voter : c'est le levier d'économie principal, de l'ordre d'un facteur égal au nombre moyen de jours de vote par personne. Sans session, 15 000 votants votant 3 jours chacun coûteraient trois fois plus cher.
Un **plafond de dépense** et une alerte à 70 % du budget OTP doivent être configurés avant l'ouverture, avec bascule automatique vers un mode « OTP SMS désactivé, WhatsApp seul » si le plafond est atteint.

### 12.7 Accessibilité

WCAG 2.1 niveau AA visé : contrastes vérifiés (§10.1), zones tactiles ≥ 44 px, focus visible, libellés associés aux champs, messages d'erreur reliés au champ (`aria-describedby`), structure de titres cohérente, textes alternatifs sur toutes les images porteuses de sens, pas d'information portée par la seule couleur, navigation clavier complète, `lang="fr"`, respect de `prefers-reduced-motion`.
Au-delà de la norme : vocabulaire simple, icônes toujours doublées d'un mot, boutons larges, possibilité d'écouter la consigne d'inscription en vidéo.

### 12.8 Environnements et qualité

Trois environnements : local, préproduction (non indexée, protégée par mot de passe), production. Jeu de données de démonstration pour la recette. Tests automatisés sur le parcours de vote (y compris double appui, code expiré, votes fermés) et sur le calcul des résultats. Revue de code obligatoire. Déploiement gelé pendant la fenêtre de vote, sauf correctif critique.

---

## 13. SEO, partage social et mesure

**Conclusion : le partage WhatsApp est le vrai canal d'acquisition ; le référencement sert la crédibilité et les archives.**

### 13.1 Partage social

Chaque fiche candidate expose ses balises Open Graph : `og:title` = « Vote pour {Prénom} — Splendide Compétition », `og:description` = une ligne reprenant catégorie et zone, `og:image` = image 1200 × 630 **générée dynamiquement** (photo de la candidate, son prénom, le logo, la mention « Vote gratuit »), `og:url` canonique, `twitter:card = summary_large_image`.
Contraintes WhatsApp : l'image d'aperçu doit peser **moins de 300 Ko**, être au format JPEG ou PNG, et l'URL doit répondre vite — WhatsApp abandonne l'aperçu si la page est lente. L'aperçu est mis en cache par WhatsApp : toute correction d'image exige un changement d'URL d'image, à prévoir dans la génération (empreinte dans le nom).
URL courtes et lisibles : `/vote/prenom-nom`. Paramètre de source `?src=` propre à chaque canal (`wa`, `fb`, `bio`, `tv`) et à chaque candidate, conservé en session pour attribuer le vote à sa source. Boutons de partage natifs (`navigator.share`) avec repli sur des liens `wa.me` et `facebook.com/sharer`.

### 13.2 Référencement

Pages indexables : accueil, concept, édition, finalistes, fiches candidates, palmarès, archives, candidater, devenir partenaire, actualités. Non indexables : `/jury`, back-office, pages de confirmation de vote.
Un titre et une méta-description uniques par page, construits à partir des données. Un `h1` par page. URL stables, redirections 301 en cas de changement de slug. `sitemap.xml` et `robots.txt` générés. Fil d'Ariane balisé.
Données structurées : `Event` pour chaque édition (nom, dates, lieu de la cérémonie, organisateur ENTREPRISE GOULI-CO), `Person` pour les lauréates `[à n'activer qu'avec leur consentement]`, `VideoObject` pour les vidéos de finale, `Organization` pour ENTREPRISE GOULI-CO, `FAQPage` sur la page Candidater.
Objectif de requêtes : « Splendide Compétition », « concours vendeuses Côte d'Ivoire », « compétition commerciale féminine », « autonomisation économique femmes Côte d'Ivoire ».

### 13.3 Mesure

Analytics sans cookie et sans donnée personnelle. Événements à suivre : `fiche_vue`, `video_lue`, `vote_demarre`, `otp_demande`, `otp_valide`, `vote_confirme`, `partage_clique` (par réseau), `partenaire_pdf_telecharge`, `partenaire_formulaire_envoye`, `candidater_whatsapp_clique`, `eligibilite_terminee`.
Chaque événement de vote porte la candidate, la catégorie et la source `src`, jamais le numéro. Entonnoir principal suivi en continu : fiche vue → vote démarré → OTP validé → vote confirmé. Tableau de bord unique dans le back-office, consultable pendant la finale par l'équipe sur tablette.

---

## 14. Conformité

**Conclusion : le site traite trois catégories de données sensibles — numéros des votants, pièces d'identité des candidates, données de carrière des candidates. Chacune a une finalité, une durée et un niveau d'accès distincts. Un juriste doit valider l'ensemble avant l'ouverture des votes.**

### 14.1 Cadre

Loi ivoirienne **n° 2013-450** relative à la protection des données à caractère personnel, et formalités auprès de l'**ARTCI** (déclaration du traitement). À faire confirmer : la nature exacte de la formalité applicable et son délai, qui conditionnent la date d'ouverture des votes. `[À VALIDER — juriste]`
Principes appliqués : consentement, finalité déterminée, minimisation, durée de conservation limitée, sécurité, droit d'accès et de suppression.

### 14.2 Registre des traitements

| Traitement | Données | Finalité | Base | Conservation proposée | Accès |
| --- | --- | --- | --- | --- | --- |
| Vote du public | Numéro **haché** (HMAC + sel serveur), 4 derniers chiffres en clair, horodatage, IP tronquée, empreinte d'appareil | Garantir l'unicité du vote et détecter la fraude | Consentement au moment du vote | **6 mois après la proclamation**, puis suppression ; conservation des agrégats sans limite `[À VALIDER]` | Super-admin, modérateur |
| Candidates | Identité, contact, niveau d'études, activité, photo, vidéo, chiffre d'affaires | Organiser la compétition et la communiquer | Consentement écrit + contrat de participation | Durée de vie de l'archive publique pour les éléments publiés ; 3 ans pour le reste `[À VALIDER]` | Super-admin, éditeur |
| Pièces d'identité | Scan de la pièce | Vérifier l'identité et l'âge | Obligation du règlement | **Suppression après la cérémonie** de l'édition | Super-admin seul, stockage privé chiffré |
| Jury | Identité, contact, notes | Évaluer les finalistes | Contrat de juré | 3 ans | Super-admin |
| Demandes partenariat / préinscription | Identité, contact, message | Répondre à la demande | Consentement | 2 ans | Super-admin, éditeur |

Règles fermes : **aucune pièce d'identité n'est jamais accessible depuis le site public**, par aucune URL, même non devinable. Le numéro d'un votant n'est jamais affiché, exporté en clair, ni réutilisé à des fins de communication. Aucun transfert à un partenaire ou sponsor.

### 14.3 Consentements des candidates

Un consentement **par usage**, enregistré individuellement et vérifiable en back-office :

| Case | Portée | Effet si refus |
| --- | --- | --- |
| Publication du nom et de la photo | Fiche, palmarès, archives | Pas de fiche publique possible : bloquant pour la finale |
| Publication de la vidéo de vente | Fiche, réseaux sociaux | Fiche sans vidéo |
| Publication du niveau d'études | Fiche, palmarès | Champ masqué |
| Publication du chiffre d'affaires | Palmarès, communication | Champ masqué, CA toujours utilisé pour le classement interne |
| Utilisation de l'image dans la communication future | Affiches, réseaux, archives | Retrait des visuels après l'édition |

Le brief ne dit pas si les candidates 2025 ont consenti à la publication de leur niveau d'études et de leur chiffre d'affaires, alors que ces données figurent déjà au palmarès. **Il faut régulariser avant la mise en ligne.** `[À VALIDER]`
Le chiffre « 4 M+ femmes touchées » doit être sourcé et sa méthode documentée avant publication : un chiffre contesté sur une page de crédibilité coûte plus qu'il ne rapporte. `[À VALIDER]`

### 14.4 Textes à publier

Règlement des votes (daté, versionné, en ligne **avant** l'ouverture), conditions générales de participation, politique de confidentialité (traitements, durées, droits, contact du responsable), mentions légales (ENTREPRISE GOULI-CO, adresses Yopougon et Gagnoa, contacts, hébergeur). Bandeau de consentement : **inutile** si l'analytics est sans cookie et sans donnée personnelle — c'est une raison supplémentaire de le choisir. Encart court dans le parcours de vote expliquant l'usage du numéro, avec lien vers la politique.

---

## 15. Livraison

**Conclusion : l'ouverture des votes est fixée au 20 janvier 2027 comme date de travail `[À CONFIRMER]`. Il reste 40 jours ouvrés d'ici la mise en ligne, pour 43 jours de développement : le périmètre doit être scindé en « avant la finale » et « après la finale ». Le découpage est détaillé dans `PLAN_DEV.md`.**

> **Date de travail retenue le 8 novembre 2026** : ouverture des votes le **mercredi 20 janvier 2027**, clôture proposée le **mercredi 3 février 2027** (14 jours) `[À VALIDER]`. Ces dates vivent dans `regles_de_vote` et `phases` : les changer ne demande aucun déploiement.

### 15.1 Périmètre MVP et estimation

Estimation en jours-homme, pour une équipe d'un développeur full-stack et d'un designer `[HYPOTHÈSE]`.

| Lot | Contenu | Design | Dév | Total |
| --- | --- | --- | --- | --- |
| L0 | Cadrage, design system, maquettes clés (accueil, fiche, vote, liste) | 6 | 2 | **8** |
| L1 | Socle technique, modèle de données, administration de l'édition et des phases | — | 5 | **5** |
| L2 | **Fiche candidate + liste + vote OTP + anti-fraude + journal d'audit** | 2 | 10 | **12** |
| L3 | Accueil à 6 états + concept + édition + contact + légales | 3 | 5 | **8** |
| L4 | Espace jury complet | 1 | 4 | **5** |
| L5 | Back-office : candidates, votes, jury, résultats, partenaires | 2 | 7 | **9** |
| L6 | Devenir partenaire + palmarès + archive 2025 simple | 2 | 3 | **5** |
| L7 | Partage social, SEO, analytics, performance | 1 | 3 | **4** |
| L8 | Test de charge, recette, revue de sécurité, mise en production, formation de l'équipe | 1 | 4 | **5** |
| | **Total MVP** | **18** | **43** | **61 j·h** |

Soit environ **6 à 7 semaines calendaires** avec un développeur et un designer travaillant en parallèle, hors délais d'obtention des contenus, des devis OTP et de la validation juridique.

### 15.2 Jalons

| Jalon | Date | Livrable | Dépendance bloquante |
| --- | --- | --- | --- |
| J0 | lundi 9 novembre 2026 | Socle technique en place | — |
| J1 | vendredi 13 novembre 2026 | Design system en code, `Header`, `Footer`, base et migrations | Logos et charte (contenus n° 1 et 2) |
| J2 | vendredi 27 novembre 2026 | **Parcours de vote fonctionnel**, dix scénarios passés | Finalistes et vidéos (contenu n° 3) |
| J3 | vendredi 11 décembre 2026 | Site public complet, 6 phases | Contenus 5 à 12 |
| J4 | mardi 22 décembre 2026 | Espace jury et back-office recettés | Liste du jury (contenu n° 7) |
| J5 | vendredi 8 janvier 2027 | Test de charge, revue de sécurité, recette 360 px | J2, J3, J4 |
| J6 | **mercredi 13 janvier 2027** | **Mise en ligne, votes fermés** | Textes légaux validés, règlement publié |
| J7 | **mercredi 20 janvier 2027** | **Ouverture des votes** | Finalistes publiées, consentements archivés, formalité ARTCI |
| J8 | mercredi 3 février 2027 `[À VALIDER]` | Clôture des votes, gel, vérification | — |

La mise en ligne doit précéder l'ouverture des votes d'au moins **sept jours** : le règlement doit être publié avant, et le site doit avoir vécu un trafic réel avant son pic.

### 15.3 V2 (après la finale 2026)

Archives complètes avec galeries, espace presse et kit presse, préinscription en ligne avec dépôt de vidéo, classement public animé, espace candidate (suivi de son statut et de ses points de vente), notifications WhatsApp sortantes (rappel de vote, résultats), tableau de bord public des chiffres, export des données d'édition pour les partenaires, version anglaise si la diaspora pèse dans les votes.
Estimation indicative V2 : **25 à 35 j·h** selon le périmètre retenu.

### 15.4 Avant l'ouverture des votes — liste de contrôle

- [ ] Règlement des votes publié, daté, versionné
- [ ] Formalité ARTCI accomplie
- [ ] Consentements des finalistes archivés
- [ ] Test de charge passé au-delà du pic prévu
- [ ] Restauration de sauvegarde testée
- [ ] Plafond de dépense OTP et alertes configurés
- [ ] Second fournisseur SMS testé en bascule
- [ ] Aperçus WhatsApp et Facebook vérifiés sur appareils réels
- [ ] Parcours de vote testé sur un Android d'entrée de gamme en 3G réelle
- [ ] Comptes jury créés et testés par au moins un juré
- [ ] Équipe formée au back-office, procédure d'astreinte écrite
- [ ] Mode dégradé testé
- [ ] FAQ « problème pour voter » en ligne et numéro de support joignable

---

## 16. Hypothèses, risques et décisions à valider

### 16.1 Risques principaux

| # | Risque | Gravité | Parade |
| --- | --- | --- | --- |
| R1 | **Échéance tendue** : 40 jours ouvrés disponibles d'ici la mise en ligne du 13 janvier 2027, pour 43 jours de développement, fêtes de fin d'année comprises | Critique | Scinder le périmètre en « avant la finale » et « après la finale » (`PLAN_DEV.md`) ; confirmer la date au plus vite ; tout glissement se paie sur le périmètre, jamais sur le lot 2 |
| R2 | Contenus non fournis à temps (photos, vidéos, textes légaux, consentements) | Élevée | Inventaire §11.1 avec responsable et date ; un contenu manquant masque proprement son bloc |
| R3 | Fraude massive sur le vote et contestation publique du résultat | Élevée | Dispositif §6.7, règlement publié, journal chaîné, gel et export |
| R4 | Facture OTP qui dérape | Moyenne | Session de 30 jours, plafonds, alertes, bascule WhatsApp seul |
| R5 | Pic de charge non absorbé pendant la finale | Élevée | Pages statiques en CDN, limitation de débit, test de charge, mode dégradé |
| R6 | Chiffre « 4 M+ femmes touchées » contesté | Moyenne | Sourcer ou retirer avant publication |
| R7 | Sources contradictoires publiées en l'état (durées, demi-finale, nombre de finalistes) | Moyenne | Arbitrages §16.3 avant rédaction des pages ; paramétrage par édition |
| R8 | Dépendance à un compte WhatsApp Business non encore validé | Élevée | Lancer la validation dès le jour 1 ; prévoir le repli SMS comme canal primaire si refus |
| R9 | Non-conformité ARTCI découverte tardivement | Moyenne | Saisir le juriste au lancement, jalon J7 bloquant |
| R10 | Équipe non autonome sur le back-office | Moyenne | Écrans en français métier, formation au jalon J6, guide d'une page |

### 16.2 Hypothèses à confirmer

| # | Hypothèse | Impact si fausse |
| --- | --- | --- |
| H1 | Rose signature proche de `#E6007E`, bleu nuit proche de `#0B1A22` | Reprise du design system et des contrastes |
| H2 | Anton et Inter rendent fidèlement les polices d'origine | Substitution typographique |
| H3 | 10 finalistes par catégorie, soit 20 au total | Dimensionnement des écrans de liste et du jury |
| H4 | Les vidéos de finale sont diffusables sur YouTube | Hébergement propre à prévoir, coût et charge |
| H5 | 15 000 votants uniques, pointe à 30 votes/s | Redimensionnement et re-chiffrage |
| H6 | Services managés hors Côte d'Ivoire acceptés | Changement d'hébergement et de base |
| H7 | Lien magique suffisant pour le jury (sans mot de passe) | Ajout d'une gestion de mots de passe |
| H8 | Une phase principale affichée suffit à l'accueil | Gestion de phases concurrentes |
| H9 | Équipe d'un développeur et d'un designer | Réestimation du planning |

### 16.3 Décisions à valider — liste consolidée

| # | Décision | Recommandation | Bloquant pour |
| --- | --- | --- | --- |
| V1 | **Pondération des résultats** | **Jury 50 % · Public 30 % · CA 20 %**, par catégorie, normalisation par le maximum de la catégorie | Calcul, règlement, page résultats |
| V2 | **Nombre de finalistes** | **10 par catégorie (20 au total)** | Liste, jury, planning |
| V3 | **Périmètre des votants** | **+225 + liste blanche diaspora**, suivi séparé | Vote, règlement, coût |
| V4 | **Fréquence de vote** | **1 vote par numéro, par catégorie et par jour** | Vote, règlement |
| V5 | **Calendrier** (ouverture et clôture des votes, cérémonie) | **Date de travail arrêtée le 8 novembre 2026 : ouverture le 20 janvier 2027, clôture proposée le 3 février.** Reste à confirmer, ainsi que la date de la cérémonie. Paramétrable en base. | Planning, règlement, textes d'accueil |
| V6 | **Libellé de positionnement** | **« La compétition commerciale féminine »** en principal ; « autonomisation économique » en registre institutionnel | Titres, SEO, accroches |
| V7 | **Durée de la phase de qualification** | Retenir la version du dossier partenaire (6 semaines diplômées / 8 semaines autodidactes) si elle est la plus récente ; sinon la plaquette | Page édition, frise |
| V8 | **Demi-finale de vente publique maintenue en 2026 ?** | Rendre l'étape activable par édition ; masquée par défaut jusqu'à confirmation | Frise, statuts de candidate |
| V9 | **Inscription : WhatsApp seul ou formulaire en ligne ?** | **WhatsApp seul au MVP**, formulaire en V2 | Page candidater, charge |
| V10 | **Prix 2026 et prix spéciaux** (montants, mérite, bonne attitude, coup de cœur du digital) | À confirmer ; les prix sont déjà paramétrables par édition | Accroche, page édition, palmarès |
| V11 | **Consentements 2025** sur le niveau d'études et le chiffre d'affaires | Régulariser avant mise en ligne du palmarès ; à défaut, masquer ces champs | Palmarès, archives |
| V12 | **Source du chiffre « 4 M+ femmes touchées »** | Sourcer ou retirer | Accueil, page partenaire |
| V25 | **Composition de la liste de partenaires** : le site tient désormais **une seule liste**, réunissant les partenaires cités par le brief et ceux de la planche de logos reçue le 8 novembre 2026 (MTN, CNJCI, La Régionale, Kindi Fondation, Ivoire Conseils & Stratégies, Win’s Design, Assistance Juridique). À confirmer : la composition finale, le **type** de chacun (MTN est enregistré comme sponsor leader, les cabinets comme techniques, faute d’information) et son **rôle affiché**. | Liste unique, modifiable en back-office (Partenaires). | Accueil, pied de page, page édition |
| V13 | **Domaine** | **Domaine dédié court** (`splendidecompetition.ci` ou plus court encore), avec redirection depuis une page de goulico.ci — le lien doit être lisible dans un message WhatsApp | URL, aperçus, SEO |
| V14 | **Coquille « COMPETTITION »** | Corriger les fichiers fournis ; le site écrit « COMPÉTITION » avec accents | Logos, visuels, titres |
| V15 | Affichage des compteurs de votes | **Masqués** pendant toute la finale | Fiche, liste |
| V16 | Prix 100 % public (coup de cœur du digital) en 2026 | **Oui**, c'est le moteur de la mobilisation | Calcul, règlement |
| V17 | Grille de critères du jury | Les 6 critères de §7.3, sur 20 points | Espace jury |
| V18 | Plafond de votes par IP et par jour | Valeur haute (connexions partagées), à fixer après un premier jour d'observation | Anti-fraude |
| V19 | Durée de conservation des numéros hachés | **6 mois après la proclamation** | Confidentialité |
| V20 | Collecte de numéros pour « être prévenu(e) » (ouverture des votes, inscriptions) | Utile, mais crée un traitement supplémentaire : à n'activer que si l'usage est prévu | Candidater, fiche |
| V21 | Montants des formules de partenariat sur le site | **Non** : contreparties sur la page, prix dans le PDF | Page partenaire |
| V22 | Localisation des données (contrainte éventuelle) | Services managés hors CI, sauf contrainte contraire | Stack, coûts |
| V23 | Bandeau secondaire d'accueil pour deux phases concurrentes | Prévoir le champ, l'activer si besoin | Accueil |
| V24 | Budget OTP maximal pour la finale | À fixer avec les devis ; conditionne les plafonds techniques | Vote, coûts |

---

## Annexes

- `docs/sitemap.mmd` — arborescence complète en Mermaid
- `docs/data-model.md` — entités, champs, relations, index
- `docs/BRIEF.md` — brief d'origine *(à déposer)*
- `docs/sources/` — dossier partenaire 2026, récap 2025, plaquette 2026, logos vectoriels, photos 2025 *(à déposer)*
