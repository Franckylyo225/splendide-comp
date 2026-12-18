/** Importe les finalistes d'une édition depuis la liste fournie par ENTREPRISE GOULI-CO.
 *
 *  Les cartes sont dans `docs/cartes/`, copiées telles quelles dans
 *  `public/finalistes/`. Elles portent le numéro, le nom, la catégorie et la
 *  commune incrustés ; le site affiche par-dessus son propre nom et sa propre
 *  catégorie, en vrai texte — c'est la version lisible par un lecteur d'écran
 *  et à 360 px. L'image est servie telle quelle, sans rognage.
 *
 *  **Ce script remplace les finalistes de l'édition.** Les participations
 *  existantes et leurs voix sont supprimées : sur l'édition 2026 ce sont les
 *  vingt « Candidate NN » du jeu de données et leurs voix fictives. Il refuse
 *  de s'exécuter sur autre chose qu'une base locale, et refuse une édition
 *  dont les résultats sont proclamés.
 *
 *  Usage : pnpm importer-finalistes [annee]
 */
import './charger-env';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import postgres from 'postgres';

/** La liste, relevée sur les cartes. L'ordre est celui des numéros.
 *
 *  Le découpage nom / prénoms suit l'usage des cartes, qui écrivent le nom de
 *  famille en premier : « DIABY FATOUMATA » devient Fatoumata Diaby à
 *  l'affichage. Pour les noms composés, le découpage est une **supposition** —
 *  signalée à la fin de l'import, et corrigeable en deux clics au back-office. */
const FINALISTES: {
  numero: number;
  nom: string;
  prenoms: string;
  categorie: 'autodidacte' | 'diplomee';
  commune: string;
  fichier: string;
  /** Vrai quand le découpage nom / prénoms n'est pas certain. */
  aVerifier?: boolean;
}[] = [
  { numero: 1, nom: 'Diaby', prenoms: 'Fatoumata', categorie: 'autodidacte', commune: 'Gagnoa', fichier: '01-diaby-fatoumata.jpg' },
  { numero: 2, nom: 'Diakité', prenoms: 'Mariam Sirala', categorie: 'diplomee', commune: 'Gagnoa', fichier: '02-diakite-mariam-sirala.jpg' },
  { numero: 3, nom: 'Sawadogo', prenoms: 'Honorine', categorie: 'autodidacte', commune: 'Gagnoa', fichier: '03-sawadogo-honorine.jpg' },
  { numero: 4, nom: 'Tayoro', prenoms: 'Grâce Princesse Joelle', categorie: 'diplomee', commune: 'Gagnoa', fichier: '04-tayoro-grace-princesse-joelle.jpg' },
  { numero: 5, nom: 'Coulibaly', prenoms: 'Ramatou', categorie: 'autodidacte', commune: 'Ouragahio', fichier: '05-coulibaly-ramatou.jpg' },
  { numero: 6, nom: 'Gonne Gouely', prenoms: 'Vanessa Christelle Elodie', categorie: 'autodidacte', commune: 'Ouragahio', fichier: '06-gonne-gouely-vanessa-christelle-elodie.jpg', aVerifier: true },
  { numero: 7, nom: 'Kane', prenoms: 'Aminata', categorie: 'autodidacte', commune: 'Ouragahio', fichier: '07-kane-aminata.jpg' },
  { numero: 8, nom: 'Koné', prenoms: 'Dindio', categorie: 'autodidacte', commune: 'Ouragahio', fichier: '08-kone-dindio.jpg' },
  { numero: 9, nom: 'Sawadogo', prenoms: 'Rasmath', categorie: 'autodidacte', commune: 'Ouragahio', fichier: '09-sawadogo-rasmath.jpg' },
  { numero: 10, nom: 'Soumahoro', prenoms: 'Sali', categorie: 'autodidacte', commune: 'Ouragahio', fichier: '10-soumahoro-sali.jpg' },
  { numero: 11, nom: 'Gondé', prenoms: 'Salimata Patricia', categorie: 'autodidacte', commune: 'Gagnoa', fichier: '11-gonde-salimata-patricia.jpg' },
  { numero: 12, nom: 'Koné', prenoms: 'Ange Djessou Scherifat', categorie: 'autodidacte', commune: 'Gagnoa', fichier: '12-kone-ange-djessou-scherifat.jpg', aVerifier: true },
  { numero: 13, nom: 'Ballo', prenoms: 'Nioh', categorie: 'autodidacte', commune: 'Ouragahio', fichier: '13-ballo-nioh.jpg' },
  { numero: 14, nom: 'Kamagate', prenoms: 'Nama', categorie: 'autodidacte', commune: 'Ouragahio', fichier: '14-kamagate-nama.jpg' },
  { numero: 15, nom: 'Kamagate', prenoms: 'Namizata', categorie: 'autodidacte', commune: 'Ouragahio', fichier: '15-kamagate-namizata.jpg' },
  { numero: 16, nom: 'Nikiema', prenoms: 'Kalidja', categorie: 'autodidacte', commune: 'Ouragahio', fichier: '16-nikiema-kalidja.jpg' },
  { numero: 17, nom: 'Timité', prenoms: 'Nakognon Mariam', categorie: 'autodidacte', commune: 'Ouragahio', fichier: '17-timite-nakognon-mariam.jpg', aVerifier: true },
];

/** Le slug sert l'URL `/vote/prenom-nom`, qui circule sur WhatsApp : il vient
 *  du nom du fichier, donc il est stable et relu par un humain. */
function slugDuFichier(fichier: string): string {
  return fichier.replace(/^\d+-/, '').replace(/\.(jpe?g|png|webp)$/i, '');
}

async function main() {
  const annee = Number(process.argv.find((a) => /^\d{4}$/.test(a)) ?? 2026);
  const url = process.env.DATABASE_URL_MIGRATION ?? process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL_MIGRATION est requis.');
  if (!['localhost', '127.0.0.1', '::1'].includes(new URL(url).hostname)) {
    throw new Error('Refus : ce script ne s’exécute que sur une base locale.');
  }

  // Les fichiers doivent être là avant d'écrire quoi que ce soit en base.
  const presents = new Set(readdirSync(join(process.cwd(), 'public', 'finalistes')));
  const manquants = FINALISTES.filter((f) => !presents.has(f.fichier));
  if (manquants.length > 0) {
    throw new Error(
      `Images absentes de public/finalistes/ : ${manquants.map((f) => f.fichier).join(', ')}`,
    );
  }

  const sql = postgres(url, { max: 1, onnotice: () => {} });

  try {
    const [edition] = await sql`
      select id, libelle, resultats_publies_le from editions where annee = ${annee}`;
    if (!edition) throw new Error(`Aucune édition ${annee}.`);
    if (edition.resultats_publies_le) {
      throw new Error(
        `Les résultats de l’édition ${annee} sont proclamés : ses finalistes ne changent plus.`,
      );
    }

    const categories = await sql`
      select id, code from categories where edition_id = ${edition.id}`;
    const parCode = new Map(categories.map((c) => [c.code as string, c.id as string]));
    for (const code of new Set(FINALISTES.map((f) => f.categorie))) {
      if (!parCode.has(code)) throw new Error(`L’édition ${annee} n’a pas la catégorie « ${code} ».`);
    }

    // `utilisateurs` n'a pas de date de création : on prend un compte actif,
    // au nom duquel seront enregistrés les consentements et le journal.
    const [admin] = await sql`
      select id from utilisateurs where desactive_le is null order by email limit 1`;
    if (!admin) throw new Error('Aucun compte du back-office : lancez `pnpm db:seed` d’abord.');

    await sql.begin(async (tx) => {
      // On repart d'une liste propre. Les voix des participations remplacées
      // s'en vont avec elles : sur 2026 ce sont les voix fictives du jeu de
      // données. `votes.participation_id` est en `restrict`, donc l'ordre
      // compte.
      const [avant] = await tx`
        select count(*)::int as participations,
               (select count(*) from votes where edition_id = ${edition.id})::int as voix
        from participations where edition_id = ${edition.id}`;

      await tx`delete from votes where edition_id = ${edition.id}`;
      await tx`
        delete from compteurs_votes where participation_id in (
          select id from participations where edition_id = ${edition.id})`;
      await tx`
        delete from anomalies where edition_id = ${edition.id}`;
      await tx`
        delete from consentements where participation_id in (
          select id from participations where edition_id = ${edition.id})`;
      await tx`delete from participations where edition_id = ${edition.id}`;
      // Les candidates orphelines du jeu de données s'en vont aussi ; les
      // vraies personnes d'une autre édition gardent leur fiche.
      await tx`
        delete from candidates c
        where not exists (select 1 from participations p where p.candidate_id = c.id)
          and not exists (select 1 from resultats r
                          join participations p2 on p2.id = r.participation_id
                          where p2.candidate_id = c.id)`;

      console.log(
        `Édition ${annee} : ${avant.participations} participation(s) et ${avant.voix} voix remplacées.`,
      );

      for (const f of FINALISTES) {
        const slug = slugDuFichier(f.fichier);
        // Les catégories ont été vérifiées plus haut ; on relit quand même,
        // parce qu'un `undefined` glissé dans un insert donnerait un NULL
        // silencieux au lieu d'une erreur.
        const categorieId = parCode.get(f.categorie);
        if (!categorieId) throw new Error(`Catégorie « ${f.categorie} » introuvable.`);
        const [candidate] = await tx`
          insert into candidates (prenom, nom, slug, ville, photo_url)
          values (${f.prenoms}, ${f.nom}, ${slug}, ${f.commune},
                  ${'/finalistes/' + f.fichier})
          returning id`;

        const [participation] = await tx`
          insert into participations (edition_id, candidate_id, categorie_id,
                                      photo_url, publiee_le, ordre_affichage)
          values (${edition.id}, ${candidate.id}, ${categorieId},
                  ${'/finalistes/' + f.fichier}, now(), ${f.numero})
          returning id`;

        await tx`insert into compteurs_votes (participation_id, votes_valides)
                 values (${participation.id}, 0)`;

        // Les consentements sont un **registre**, pas une formalité : on
        // n'enregistre comme accordé que ce que la fourniture des cartes
        // atteste — le nom et la photo, destinés à être publiés. Le reste
        // attend un document signé, et le site masque ce qui n'est pas
        // accordé.
        for (const [type, accorde] of [
          ['nom_photo', true],
          ['video', false],
          ['niveau_etudes', false],
          ['chiffre_affaires', false],
          ['communication_future', false],
        ] as const) {
          await tx`
            insert into consentements (participation_id, type, accorde, saisi_par)
            values (${participation.id}, ${tx.unsafe(`'${type}'::type_consentement`)},
                    ${accorde}, ${admin.id})`;
        }
      }

      await tx`
        select audit_append('admin', ${admin.id}, 'finalistes.importees', 'edition',
                            ${edition.id},
                            ${JSON.stringify({ annee, nombre: FINALISTES.length })}::jsonb)`;
    });

    console.log(`\n${FINALISTES.length} finalistes importées dans « ${edition.libelle} ».`);
    console.log('\nNoms tels qu’ils s’afficheront :');
    for (const f of FINALISTES) {
      console.log(
        `  ${String(f.numero).padStart(2, '0')}  ${f.prenoms} ${f.nom}` +
          `  · ${f.categorie === 'diplomee' ? 'Diplômée' : 'Autodidacte'} · ${f.commune}` +
          (f.aVerifier ? '   ← découpage nom / prénoms à vérifier' : ''),
      );
    }
    console.log(
      '\nSeul le consentement nom-et-photo est enregistré comme accordé.\n' +
        'Vidéo, niveau d’études, chiffre d’affaires et communication future attendent\n' +
        'un document signé : le site masque ce qui n’est pas accordé.',
    );
  } finally {
    await sql.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
