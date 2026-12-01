/** Jeu de données de développement.
 *
 *  Deux états possibles, parce que le site en a deux :
 *
 *   - **par défaut, « sans compétition »** : seules les archives de l'édition
 *     2025 sont en ligne. Aucune compétition n'est en cours, aucun vote n'est
 *     possible, aucune donnée factice n'est publiée. C'est l'état dans lequel
 *     le site attend que l'équipe crée l'édition suivante depuis le
 *     back-office (Éditions → Nouvelle édition).
 *
 *   - **`--demo`** : ajoute une édition 2026 en pleine finale digitale — 20
 *     finalistes aux noms de remplacement, 5 jurés, des votes générés, deux
 *     anomalies — plus un brouillon 2027. C'est ce dont les parcours
 *     Playwright et le développement des écrans de compétition ont besoin.
 *
 *  Ce qui vient des sources (brief §« Édition 2025 ») est réel : palmarès,
 *  chiffres, partenaires, montants 2025. Tout le reste est explicitement
 *  factice et marqué comme tel. Aucune personne n'est inventée.
 *
 *  Autres options : `--reel` pose les dates de travail réelles de la finale
 *  2027 (20 janvier → 3 février), `--securise` rallume le code de vote et le
 *  second facteur du back-office.
 */
import './charger-env';
import postgres from 'postgres';
import {
  CRITERES_PAR_DEFAUT,
  ETAPES_PAR_DEFAUT,
  FAQ_VOTE_PAR_DEFAUT,
  INDICATIFS_PAR_DEFAUT,
  textesPhaseParDefaut,
} from '../src/modules/edition/modele';

/** Sans ce drapeau, le site reste « sans compétition » : archives 2025 seules. */
const DEMO = process.argv.includes('--demo');

const REEL = process.argv.includes('--reel');

/** Pendant la recette, le code de vote et le second facteur du back-office
 *  sont désactivés : ils gênent les essais et n'apportent rien en local.
 *  `--securise` remet les deux en marche, comme en production. */
const SECURISE = process.argv.includes('--securise');

const OUVERTURE_REELLE = new Date('2027-01-20T00:00:00Z');
const FERMETURE_REELLE = new Date('2027-02-03T23:59:59Z');

/** Identifiants de développement, volontairement fixes et documentés : ils
 *  ne fonctionnent que sur une base locale. */
const MOT_DE_PASSE_DEV = 'splendide-dev-2026';
const SECRET_TOTP_DEV = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

/** La liste **unique** des partenaires du site : plus de rattachement à une
 *  édition. Elle réunit les noms cités par le brief (ministères, mairies,
 *  Agence Emploi Jeunes, RTI…) et ceux du tableau de logos fourni par Gouli &
 *  Co le 8 novembre 2026. L'ordre du tableau est l'ordre d'affichage, et le
 *  rôle est celui montré sous le logo.
 *
 *  `[À VALIDER]` Confirmer la composition et les rôles de cette liste. */
const CATALOGUE: {
  nom: string;
  type: string;
  logo?: string;
  role?: string;
}[] = [
  { nom: 'M. Amadou Coulibaly', type: 'personnalite', role: 'Parrain de l’édition' },
  { nom: 'Prissy la Dégameuse', type: 'personnalite', role: 'Mentor' },
  { nom: 'MTN', type: 'sponsor_leader', logo: 'mtn', role: 'Sponsor principal' },
  { nom: 'ADN Consulting', type: 'sponsor_epreuve', logo: 'adn-consulting', role: 'Sponsor d’épreuve · offre Contrachap' },
  { nom: 'Flash Savon de Marseille (G2I)', type: 'sponsor_epreuve', role: 'Sponsor d’épreuve' },
  { nom: 'Ministère de la Communication', type: 'institutionnel' },
  { nom: 'Ministère de la Femme, de la Famille et de l’Enfant', type: 'institutionnel' },
  { nom: 'Agence Emploi Jeunes', type: 'institutionnel' },
  { nom: 'Commune de Yopougon', type: 'institutionnel', logo: 'commune-yopougon' },
  { nom: 'Mairie de Koumassi', type: 'institutionnel' },
  { nom: 'Conseil national des jeunes de Côte d’Ivoire', type: 'institutionnel', logo: 'cnjci' },
  { nom: 'La Régionale', type: 'institutionnel', logo: 'la-regionale' },
  { nom: 'Kindi Fondation', type: 'institutionnel', logo: 'kindi-fondation' },
  { nom: 'Ivoire Conseils & Stratégies', type: 'technique', logo: 'ivoire-conseils-strategies' },
  { nom: 'Win’s Design', type: 'technique', logo: 'wins-design' },
  { nom: 'Assistance Juridique', type: 'technique', logo: 'assistance-juridique' },
  { nom: 'RTI', type: 'media' },
  { nom: 'Life TV', type: 'media', logo: 'life-tv' },
  { nom: 'Life Radio 107.7', type: 'media', logo: 'life-radio' },
  { nom: 'AfrikMag', type: 'media', logo: 'afrikmag' },
  { nom: 'Educarrière.ci', type: 'media', logo: 'educarriere' },
];

/** Tirage déterministe : deux exécutions du jeu de données donnent les mêmes
 *  chiffres, sinon les captures d'écran et les recettes ne sont pas comparables. */
function alea(graine: number) {
  let s = graine;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

async function main() {
  const url = process.env.DATABASE_URL_MIGRATION ?? process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL_MIGRATION est requis.');
  if (!['localhost', '127.0.0.1', '::1'].includes(new URL(url).hostname)) {
    throw new Error('Refus : le jeu de données ne s’installe que sur une base locale.');
  }

  const sql = postgres(url, { max: 1, onnotice: () => {} });

  try {
    await sql.unsafe(`
      TRUNCATE journal_audit, anomalies, compteurs_votes, votes, otp_demandes, votants,
               notes, criteres_jury, jures, resultats, consentements, participations,
               candidates, prix, regles_de_vote, phases, categories, zones,
               partenaires, contenus, medias, demandes,
               utilisateurs, editions RESTART IDENTITY CASCADE;
    `);

    /* ---------------------------------------------------------------- */
    /* Comptes du back-office                                            */
    /* ---------------------------------------------------------------- */
    // Comptes de développement. Le mot de passe et le secteur TOTP sont fixes
    // et connus : ils ne servent qu'en local, et le contrôle de `env.ts` refuse
    // de démarrer en production avec des valeurs de développement.
    const { hacherMotDePasse } = await import('../src/modules/admin/auth');
    const empreinte = await hacherMotDePasse(MOT_DE_PASSE_DEV);

    await sql`
      insert into utilisateurs (nom, email, role, mot_de_passe_hash, deux_facteurs_actif,
                                deux_facteurs_secret) values
        ('Awa K.', 'admin@goulico.ci', 'super_admin', ${empreinte}, ${SECURISE}, ${SECRET_TOTP_DEV}),
        ('Éditrice contenus', 'contenus@goulico.ci', 'editeur', ${empreinte}, false, null),
        ('Modération des votes', 'votes@goulico.ci', 'moderateur', ${empreinte}, ${SECURISE}, ${SECRET_TOTP_DEV})`;
    const [admin] = await sql`select id from utilisateurs where role = 'super_admin'`;

    /* ---------------------------------------------------------------- */
    /* Partenaires                                                       */
    /* ---------------------------------------------------------------- */
    const partenaires: Record<string, string> = {};
    for (const [i, p] of CATALOGUE.entries()) {
      const [ligne] = await sql`
        insert into partenaires (nom, type, logo_url, role_affiche, ordre)
        values (${p.nom}, ${sql.unsafe(`'${p.type}'::type_partenaire`)},
                ${p.logo ? `/partenaires/${p.logo}.png` : null},
                ${p.role ?? null}, ${i + 1})
        returning id`;
      partenaires[p.nom] = ligne.id;
    }
    const avecLogo = CATALOGUE.filter((p) => p.logo).length;

    /* ================================================================ */
    /* ÉDITION 2025 — archivée, chiffres et palmarès réels               */
    /* ================================================================ */
    const [e2025] = await sql`
      insert into editions (annee, libelle, slug, phase_courante, est_publiee,
                            resultats_publies_le, poids_jury, poids_public, poids_ca)
      values (2025, 'Édition 2025', '2025', 'archivee', true, '2025-12-15T18:00:00Z', 0.5, 0.3, 0.2)
      returning id`;

    const [zone2025] = await sql`
      insert into zones (edition_id, nom, slug, ordre) values (${e2025.id}, 'Abidjan', 'abidjan', 1)
      returning id`;

    const [auto2025] = await sql`
      insert into categories (edition_id, code, nom, ordre)
      values (${e2025.id}, 'autodidacte', 'Autodidacte', 1) returning id`;
    const [dipl2025] = await sql`
      insert into categories (edition_id, code, nom, ordre)
      values (${e2025.id}, 'diplomee', 'Diplômée', 2) returning id`;

    // Les votes 2025 sont clos depuis longtemps ; `exige_otp` suit quand même le
    // réglage de recette, parce que l'édition suivante hérite de ces règles
    // quand l'équipe la crée depuis le back-office.
    await sql`
      insert into regles_de_vote (edition_id, ouverture, fermeture, indicatifs_autorises,
                                  reglement_version, exige_otp)
      values (${e2025.id}, '2025-11-20T00:00:00Z', '2025-12-04T23:59:59Z',
              ${sql.array(INDICATIFS_PAR_DEFAUT)}, 'v1 · édition 2025', ${SECURISE})`;

    // Palmarès réel de l'édition 2025.
    const laureates = [
      {
        prenom: 'Christianne',
        nom: 'Adjei',
        slug: 'christianne-adjei',
        categorie: dipl2025.id,
        niveau: 'Licence en droit',
        activite: 'Commerciale en entreprise',
        ca: 1_320_500,
        prix: 'Meilleure Splendide Diplômée',
        montant: 1_000_000,
      },
      {
        prenom: 'Sadia Blandine',
        nom: 'Wongbe',
        slug: 'sadia-blandine-wongbe',
        categorie: auto2025.id,
        niveau: null,
        activite:
          'Commerçante et transporteuse, présidente d’une association de femmes exerçant des métiers d’homme',
        ca: 1_508_500,
        prix: 'Meilleure Splendide Autodidacte',
        montant: 1_000_000,
      },
      {
        prenom: 'Grace',
        nom: 'Diby',
        slug: 'grace-diby',
        categorie: dipl2025.id,
        niveau: 'Bac+2',
        activite: 'Commerçante et décoratrice d’évènements',
        ca: 942_500,
        prix: 'Prix spécial du mérite',
        montant: 200_000,
      },
    ];

    for (const [index, l] of laureates.entries()) {
      const [c] = await sql`
        insert into candidates (prenom, nom, slug, activite)
        values (${l.prenom}, ${l.nom}, ${l.slug}, ${l.activite}) returning id`;
      const [part] = await sql`
        insert into participations (edition_id, candidate_id, zone_id, categorie_id, statut,
                                   niveau_etudes, ca_competition_fcfa, publiee_le, ordre_affichage)
        values (${e2025.id}, ${c.id}, ${zone2025.id}, ${l.categorie}, 'laureate',
                ${l.niveau}, ${l.ca}, '2025-11-15T00:00:00Z', ${index + 1}) returning id`;
      // Consentements : le brief signale que ceux de 2025 restent à régulariser
      // (V11). Le niveau d'études et le chiffre d'affaires sont donc enregistrés
      // comme non accordés, et masqués par le site jusqu'à régularisation.
      for (const [type, accorde] of [
        ['nom_photo', true],
        ['video', true],
        ['niveau_etudes', false],
        ['chiffre_affaires', false],
        ['communication_future', true],
      ] as const) {
        await sql`
          insert into consentements (participation_id, type, accorde, saisi_par)
          values (${part.id}, ${sql.unsafe(`'${type}'::type_consentement`)}, ${accorde}, ${admin.id})`;
      }

      const [prixLigne] = await sql`
        insert into prix (edition_id, nom, montant_fcfa, categorie_id, mode_attribution)
        values (${e2025.id}, ${l.prix}, ${l.montant}, ${l.categorie}, 'score_global') returning id`;
      await sql`
        insert into resultats (edition_id, prix_id, participation_id, rang, ca_retenu,
                               publie_le, calcule_par)
        values (${e2025.id}, ${prixLigne.id}, ${part.id}, 1, ${l.ca},
                '2025-12-15T18:00:00Z', ${admin.id})`;
    }

    // Coup de cœur du digital 2025 : 100 % vote du public, remporté par Sadia.
    const [coupDeCoeur] = await sql`
      insert into prix (edition_id, nom, montant_fcfa, mode_attribution, description)
      values (${e2025.id}, 'Coup de cœur du digital', 100000, 'vote_public_seul',
              'Attribué à 100 % par le vote du public.') returning id`;
    const [sadia] = await sql`
      select p.id from participations p
      join candidates c on c.id = p.candidate_id
      where p.edition_id = ${e2025.id} and c.slug = 'sadia-blandine-wongbe'`;
    await sql`
      insert into resultats (edition_id, prix_id, participation_id, rang, publie_le, calcule_par)
      values (${e2025.id}, ${coupDeCoeur.id}, ${sadia.id}, 1, '2025-12-15T18:00:00Z', ${admin.id})`;

    // Autres récompenses citées par les sources, sans lauréate nommée.
    await sql`
      insert into prix (edition_id, nom, montant_fcfa, mode_attribution, description, ordre) values
        (${e2025.id}, 'Prime de participation', 60000, 'decision_organisateur', 'Versée à chaque finaliste.', 10),
        (${e2025.id}, 'Prime de la bonne attitude', 100000, 'decision_organisateur', null, 11)`;

    // Chiffres publiés de l'édition 2025, tels qu'ils figurent dans les sources.
    // Le chiffre « 4 M+ femmes touchées » est volontairement absent : sa source
    // et sa méthode doivent être établies avant publication (brief V12).
    await sql`
      insert into contenus (type, edition_id, slug, titre, blocs, publie_le)
      values ('page', ${e2025.id}, 'chiffres', 'Les chiffres de 2025',
              ${sql.json({
                chiffres: [
                  { valeur: '350', libelle: 'femmes préinscrites' },
                  { valeur: '5,5 M', libelle: 'FCFA de ventes en 25 jours' },
                  { valeur: '3,5 M+', libelle: 'FCFA de récompenses' },
                  {
                    valeur: '7 M',
                    libelle: "FCFA financés par l'Agence Emploi Jeunes pour 7 finalistes",
                  },
                ],
              })}, now())`;

    // Textes du bandeau pour l'édition 2025.
    for (const [phase, textes] of Object.entries(textesPhaseParDefaut(2025))) {
      await sql`
        insert into contenus (type, edition_id, slug, titre, blocs, publie_le)
        values ('texte_phase', ${e2025.id}, ${phase}, ${textes.surtitre},
                ${sql.json(textes)}, now())`;
    }
    await sql`
      insert into contenus (type, edition_id, slug, titre, blocs, publie_le)
      values ('faq', ${e2025.id}, 'faq-vote', 'Questions sur le vote',
              ${sql.json({ questions: FAQ_VOTE_PAR_DEFAUT })}, now())`;

    console.log(
      `Liste des partenaires : ${CATALOGUE.length} enregistrés (${avecLogo} avec logo).`,
    );

    console.log(
      `Comptes du back-office : admin@goulico.ci / ${MOT_DE_PASSE_DEV}` +
        (SECURISE ? ' · second facteur TOTP actif' : ' · second facteur désactivé'),
    );
    if (!SECURISE) {
      console.log(
        '  Recette simplifiée : pas de code de vote, pas de second facteur.\n' +
          '  `pnpm db:seed --securise` rallume les deux, comme en production.',
      );
    }

    console.log(
      `Édition 2025 : palmarès réel installé (3 lauréates, 5 prix, 4 chiffres).`,
    );

    /* ================================================================ */
    /* Sans --demo : on s'arrête là. Le site est « sans compétition »     */
    /* ================================================================ */
    if (!DEMO) {
      // Le journal raconte l'histoire de l'édition archivée, et rien d'autre :
      // aucune ligne ne doit laisser croire qu'une compétition est en cours.
      for (const [acteur, acteurId, action] of [
        ['systeme', null, 'edition.creee'],
        ['admin', admin.id, 'edition.lancee'],
        ['admin', admin.id, 'resultats.publies'],
      ] as const) {
        await sql`select audit_append(${sql.unsafe(`'${acteur}'::acteur_audit`)}, ${acteurId},
                                      ${action}, 'edition', ${e2025.id})`;
      }

      console.log(
        '\nSite sans compétition : seules les archives 2025 sont en ligne.\n' +
          '  Aucune édition en cours, aucun vote possible, aucune donnée factice publiée.\n' +
          '  L’équipe crée l’édition suivante depuis le back-office : Éditions → Nouvelle édition.\n' +
          '  `pnpm db:seed --demo` installe en plus une édition 2026 en pleine finale\n' +
          '  (20 finalistes factices, jury, votes générés) : c’est ce qu’attend `pnpm e2e`.',
      );
      return;
    }

    /* ================================================================ */
    /* ÉDITION 2026 — en cours, finale digitale, votes ouverts           */
    /* ================================================================ */
    const maintenant = new Date();
    const ouverture = REEL
      ? OUVERTURE_REELLE
      : new Date(maintenant.getTime() - 3 * 24 * 3600 * 1000);
    const fermeture = REEL
      ? FERMETURE_REELLE
      : new Date(maintenant.getTime() + 11 * 24 * 3600 * 1000);

    const [e2026] = await sql`
      insert into editions (annee, libelle, slug, region_honneur, lieu_ceremonie,
                            phase_courante, est_publiee, nb_finalistes_par_categorie,
                            poids_jury, poids_public, poids_ca)
      values (2026, 'Édition 2026', '2026', 'Le Ghô', 'Région du Ghô',
              'votes_ouverts', true, 10, 0.5, 0.3, 0.2)
      returning id`;

    const [zAbidjan] = await sql`
      insert into zones (edition_id, nom, slug, ordre, nb_qualifiees, nb_prospection)
      values (${e2026.id}, 'Abidjan et communes périphériques', 'abidjan', 1, 40, 20) returning id`;
    const [zGho] = await sql`
      insert into zones (edition_id, nom, slug, ordre, nb_qualifiees, nb_prospection)
      values (${e2026.id}, 'Le Ghô', 'le-gho', 2, 40, 20) returning id`;

    const [auto] = await sql`
      insert into categories (edition_id, code, nom, description_simple, niveau_etudes_min, ordre)
      values (${e2026.id}, 'autodidacte', 'Autodidacte',
              'Tu n’as pas été à l’école, ou tu as arrêté tôt ? Cette catégorie est pour toi.',
              null, 1) returning id`;
    const [dipl] = await sql`
      insert into categories (edition_id, code, nom, description_simple, niveau_etudes_min, ordre)
      values (${e2026.id}, 'diplomee', 'Diplômée',
              'Tu as au moins une première année après le bac ? Cette catégorie est pour toi.',
              'bac+1', 2) returning id`;

    await sql`
      insert into regles_de_vote (edition_id, ouverture, fermeture, indicatifs_autorises,
                                  reglement_version, affichage_compteurs, exige_otp)
      values (${e2026.id}, ${ouverture}, ${fermeture}, ${sql.array(INDICATIFS_PAR_DEFAUT)},
              'v1 · édition 2026', 'masques', ${SECURISE})`;

    // Les sept étapes du format, reprises du modèle partagé : les durées
    // contradictoires entre la plaquette et le dossier partenaire (V7) y restent
    // en texte libre, et la demi-finale y est désactivée jusqu'à confirmation (V8).
    let ordre = 1;
    for (const etape of ETAPES_PAR_DEFAUT) {
      const estFinale = etape.code === 'finale_digitale';
      await sql`
        insert into phases (edition_id, code, nom, description, duree_affichee, est_active, ordre,
                            date_debut, date_fin)
        values (${e2026.id}, ${sql.unsafe(`'${etape.code}'::code_phase`)}, ${etape.nom},
                ${etape.description}, ${etape.dureeAffichee}, ${etape.estActive}, ${ordre++},
                ${estFinale ? ouverture : null}, ${estFinale ? fermeture : null})`;
    }

    // Prix 2026 : montants repris de 2025, à confirmer (V10).
    await sql`
      insert into prix (edition_id, nom, montant_fcfa, categorie_id, mode_attribution, ordre)
      values (${e2026.id}, 'Meilleure Splendide Autodidacte', 1000000, ${auto.id}, 'score_global', 1)`;
    await sql`
      insert into prix (edition_id, nom, montant_fcfa, categorie_id, mode_attribution, ordre)
      values (${e2026.id}, 'Meilleure Splendide Diplômée', 1000000, ${dipl.id}, 'score_global', 2)`;
    await sql`
      insert into prix (edition_id, nom, montant_fcfa, mode_attribution, description, ordre) values
        (${e2026.id}, 'Coup de cœur du digital', 100000, 'vote_public_seul',
         'Attribué à 100 % par le vote du public, toutes catégories confondues.', 3),
        (${e2026.id}, 'Prix spécial du mérite', 200000, 'decision_organisateur', null, 4),
        (${e2026.id}, 'Prime de la bonne attitude', 100000, 'decision_organisateur', null, 5),
        (${e2026.id}, 'Prime de participation', 60000, 'decision_organisateur',
         'Versée à chaque finaliste.', 6)`;

    /* --- Les 20 finalistes : noms de remplacement, à remplacer par les vraies --- */
    const finalistes: { id: string; participationId: string; categorieId: string; numero: number }[] = [];
    for (let i = 1; i <= 20; i++) {
      const numero = String(i).padStart(2, '0');
      const estAuto = i <= 10;
      const categorieId = estAuto ? auto.id : dipl.id;
      const zoneId = i % 3 === 0 ? zGho.id : zAbidjan.id;

      const [c] = await sql`
        insert into candidates (prenom, nom, slug, activite, bio_courte)
        values (${'Candidate'}, ${numero}, ${'candidate-' + numero},
                ${'[Activité en une ligne]'},
                ${'[Présentation de 4 à 6 lignes écrite par la candidate.]'})
        returning id`;
      const [part] = await sql`
        insert into participations (edition_id, candidate_id, zone_id, categorie_id, statut,
                                   niveau_etudes, presentation, fournisseur_video, video_ref,
                                   ca_competition_fcfa, publiee_le, ordre_affichage)
        values (${e2026.id}, ${c.id}, ${zoneId}, ${categorieId}, 'finaliste',
                ${estAuto ? null : '[Niveau d’études]'},
                ${'[Présentation de 4 à 6 lignes écrite par la candidate.]'},
                'youtube', null,
                ${300_000 + i * 37_500}, now(), ${i})
        returning id`;
      for (const [type, accorde] of [
        ['nom_photo', true],
        ['video', true],
        ['niveau_etudes', !estAuto],
        ['chiffre_affaires', i % 4 !== 0], // une finaliste sur quatre refuse : le site doit masquer
        ['communication_future', true],
      ] as const) {
        await sql`
          insert into consentements (participation_id, type, accorde, saisi_par)
          values (${part.id}, ${sql.unsafe(`'${type}'::type_consentement`)}, ${accorde}, ${admin.id})`;
      }
      await sql`insert into compteurs_votes (participation_id, votes_valides) values (${part.id}, 0)`;
      finalistes.push({ id: c.id, participationId: part.id, categorieId, numero: i });
    }

    /* --- Jury : 5 jurés numérotés, grille de 6 critères --- */
    const criteres: string[] = [];
    for (const critere of CRITERES_PAR_DEFAUT) {
      const [cr] = await sql`
        insert into criteres_jury (edition_id, nom, aide, poids, note_max, ordre)
        values (${e2026.id}, ${critere.nom}, ${critere.aide}, ${critere.poids},
                ${critere.noteMax}, ${criteres.length + 1}) returning id`;
      criteres.push(cr.id);
    }

    const jures: string[] = [];
    for (let i = 1; i <= 5; i++) {
      const [j] = await sql`
        insert into jures (edition_id, nom, fonction, email, publie, categories_affectees)
        values (${e2026.id}, ${'Juré ' + i}, ${'[Fonction]'}, ${'jure' + i + '@exemple.ci'}, false,
                ${sql.array([auto.id, dipl.id], 2950)})
        returning id`;
      jures.push(j.id);
    }

    /* --- Notation en cours : trois jurés sur cinq ont commencé --- */
    const tirage = alea(2026);
    for (const [indexJure, jureId] of jures.slice(0, 3).entries()) {
      // Le premier juré a tout validé, le deuxième la moitié, le troisième des brouillons.
      const aNoter = [20, 10, 6][indexJure];
      for (const f of finalistes.slice(0, aNoter)) {
        const etat = indexJure === 0 ? 'validee' : indexJure === 1 ? 'validee' : 'brouillon';
        for (const critereId of criteres) {
          // Entiers : la grille du jury ne propose que 0 à 10, pas de demi-point.
          const valeur = Math.round(5 + tirage() * 5);
          await sql`
            insert into notes (jure_id, participation_id, critere_id, valeur, etat, validee_le)
            values (${jureId}, ${f.participationId}, ${critereId}, ${valeur},
                    ${sql.unsafe(`'${etat}'::etat_note`)},
                    ${etat === 'validee' ? maintenant : null})`;
        }
      }
    }

    /* --- Votes fictifs : trois jours de finale, pour peupler le back-office --- */
    // La fenêtre est respectée : les votes tombent entre l'ouverture et maintenant.
    const debutVotes = ouverture.getTime();
    const finVotes = Math.min(maintenant.getTime(), fermeture.getTime());
    const peutGenerer = finVotes > debutVotes;

    let nbVotes = 0;
    if (peutGenerer) {
      // Popularité inégale : une tête de course par catégorie, une traîne longue.
      const poids = finalistes.map((f, i) => (i % 10 === 0 ? 6 : i % 10 === 1 ? 4 : 1 + tirage()));

      const nbVotants = 900;
      for (let v = 0; v < nbVotants; v++) {
        const indicatif = tirage() < 0.93 ? '225' : '33';
        const [votant] = await sql`
          insert into votants (telephone_hash, telephone_4, indicatif_pays, nb_votes_total)
          values (${'demo-' + v.toString().padStart(4, '0')},
                  ${String(1000 + (v % 9000)).slice(-4)}, ${indicatif}, 0)
          returning id`;

        // Chaque votant vote 1 à 3 jours, dans une ou deux catégories.
        const jours = 1 + Math.floor(tirage() * 3);
        for (let j = 0; j < jours; j++) {
          const instant = new Date(debutVotes + tirage() * (finVotes - debutVotes));
          const jour = instant.toISOString().slice(0, 10);
          for (const categorieId of tirage() < 0.55 ? [auto.id, dipl.id] : [auto.id]) {
            const candidats = finalistes.filter((f) => f.categorieId === categorieId);
            let seuil = tirage() * candidats.reduce((a, f) => a + poids[f.numero - 1], 0);
            const choisie =
              candidats.find((f) => (seuil -= poids[f.numero - 1]) <= 0) ?? candidats[0];
            try {
              await sql`
                insert into votes (edition_id, participation_id, categorie_id, votant_id,
                                   jour_vote, cree_le, canal_source, pays, ip_tronquee)
                values (${e2026.id}, ${choisie.participationId}, ${categorieId}, ${votant.id},
                        ${jour}, ${instant}, ${tirage() < 0.8 ? 'wa' : 'fb'},
                        ${indicatif === '225' ? 'CI' : 'FR'},
                        ${'41.207.' + Math.floor(tirage() * 255) + '.0'})`;
              nbVotes++;
            } catch {
              // Collision sur l'unicité : le votant avait déjà voté ce jour-là
              // dans cette catégorie. C'est exactement ce que la règle doit faire.
            }
          }
        }
        await sql`update votants set nb_votes_total =
          (select count(*) from votes where votant_id = ${votant.id}) where id = ${votant.id}`;
      }

      await sql`
        insert into compteurs_votes (participation_id, votes_valides)
        select participation_id, count(*) from votes where etat = 'valide'
        group by participation_id
        on conflict (participation_id) do update set votes_valides = excluded.votes_valides,
                                                     maj_le = now()`;

      // Deux anomalies, pour que l'écran de modération ait de la matière.
      const suspecte = finalistes[1];
      await sql`
        insert into anomalies (edition_id, participation_id, type, score, details) values
          (${e2026.id}, ${suspecte.participationId}, 'pic_horaire', 8.40,
           ${sql.json({ votes_par_heure: 148, moyenne: 17, fenetre: '21h–22h' })}),
          (${e2026.id}, ${suspecte.participationId}, 'concentration_ip', 6.10,
           ${sql.json({ ip: '41.207.185.0', votes: 23, part: '14 %' })})`;
    }

    /* --- Contenus : textes de phase et FAQ du vote --- */
    for (const [phase, textes] of Object.entries(textesPhaseParDefaut(2026))) {
      await sql`
        insert into contenus (type, edition_id, slug, titre, blocs, publie_le)
        values ('texte_phase', ${e2026.id}, ${phase}, ${textes.surtitre},
                ${sql.json(textes)}, now())`;
    }
    await sql`
      insert into contenus (type, edition_id, slug, titre, blocs, publie_le)
      values ('faq', ${e2026.id}, 'faq-vote', 'Questions sur le vote',
              ${sql.json({ questions: FAQ_VOTE_PAR_DEFAUT })}, now())`;

    console.log(
      `Édition 2026 : 20 finalistes (noms de remplacement), 5 jurés, 6 critères, ` +
        `${nbVotes} votes fictifs, 2 anomalies.`,
    );

    /* ================================================================ */
    /* ÉDITION 2027 — brouillon, pour l'assistant de lancement           */
    /* ================================================================ */
    const [e2027] = await sql`
      insert into editions (annee, libelle, slug, phase_courante, est_publiee)
      values (2027, 'Édition 2027', '2027', 'competition_en_cours', false) returning id`;
    await sql`
      insert into regles_de_vote (edition_id, indicatifs_autorises)
      values (${e2027.id}, ${sql.array(INDICATIFS_PAR_DEFAUT)})`;
    console.log('Édition 2027 : brouillon prêt pour l’assistant de lancement.');

    /* ================================================================ */
    /* Demandes reçues et journal d'audit                                */
    /* ================================================================ */
    await sql`
      insert into demandes (type, organisation, nom, fonction, email, telephone,
                            type_partenariat, message, source_page, consentement_contact) values
        ('partenariat', '[Organisation]', '[Nom du contact]', '[Fonction]',
         'contact@exemple.ci', '+2250707000001', 'sponsor_epreuve',
         '[Message de la demande de partenariat.]', '/devenir-partenaire', true),
        ('presse', '[Rédaction]', '[Journaliste]', 'Journaliste',
         'presse@exemple.ci', null, null, '[Demande d’interview.]', '/presse', true),
        ('contact', null, '[Votante]', null, null, '+2250707000002', null,
         '[Je n’ai pas reçu mon code.]', '/contact', false)`;

    // Le journal doit raconter l'histoire de l'édition, pas commencer à vide.
    for (const [acteur, acteurId, action, cible, cibleId] of [
      ['systeme', null, 'edition.creee', 'edition', e2026.id],
      ['admin', admin.id, 'edition.lancee', 'edition', e2026.id],
      ['admin', admin.id, 'finalistes.publiees', 'edition', e2026.id],
      ['admin', admin.id, 'votes.ouverts', 'edition', e2026.id],
    ] as const) {
      await sql`select audit_append(${sql.unsafe(`'${acteur}'::acteur_audit`)}, ${acteurId},
                                    ${action}, ${cible}, ${cibleId})`;
    }

    const [{ hash }] = await sql`select hash from journal_audit order by id desc limit 1`;
    console.log(`Journal d'audit : 4 lignes, racine ${String(hash).slice(0, 16)}…`);

    console.log(
      REEL
        ? `\nFenêtre de vote : dates réelles, du 20 janvier au 3 février 2027.\n` +
            `  Aucun vote n'est possible aujourd'hui : relancez sans --reel pour développer.`
        : `\nFenêtre de vote ouverte pour le développement : du ${ouverture.toISOString().slice(0, 16)} ` +
            `au ${fermeture.toISOString().slice(0, 16)}.\n` +
            `  \`pnpm db:seed --reel\` pose les dates de travail réelles (20 janvier → 3 février 2027).`,
    );
  } finally {
    await sql.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
