import type { Metadata } from 'next';
import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { categories, editions } from '@/db/schema';
import { PageLegale, type SectionLegale } from '@/ui/components/PageLegale';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Conditions de participation',
  description:
    'Qui peut s’inscrire à Splendide Compétition, avec quelles pièces, et quels engagements la participation implique.',
};

/** Le texte contractuel complet est rédigé par un juriste (brief §11.1, n° 10).
 *  En attendant, cette page expose ce que les sources établissent déjà, et
 *  signale clairement ce qui manque plutôt que de l'inventer. */
export default async function PageConditions() {
  const [edition] = await db
    .select()
    .from(editions)
    .where(eq(editions.estPubliee, true))
    .orderBy(desc(editions.annee))
    .limit(1);

  const lesCategories = edition
    ? await db.select().from(categories).where(eq(categories.editionId, edition.id))
    : [];

  const sections: SectionLegale[] = [
    {
      id: 'qui',
      titre: 'Qui peut participer',
      contenu: (
        <ul className="list-disc space-y-s-2 pl-s-6">
          <li>Être une femme âgée de 20 à 40 ans.</li>
          <li>
            Résider dans l’une des zones de l’édition
            {edition?.regionHonneur ? `, dont la région à l’honneur : ${edition.regionHonneur}` : ''}.
          </li>
          <li>Disposer d’une pièce d’identité valide.</li>
          <li>Avec ou sans diplôme : chaque profil a sa catégorie.</li>
        </ul>
      ),
    },
    {
      id: 'categories',
      titre: 'Les catégories',
      contenu:
        lesCategories.length > 0 ? (
          <ul className="list-disc space-y-s-2 pl-s-6">
            {lesCategories.map((c) => (
              <li key={c.id}>
                <strong>{c.nom}</strong>
                {c.descriptionSimple ? ` — ${c.descriptionSimple}` : ''}
              </li>
            ))}
          </ul>
        ) : (
          <p>Les catégories de l’édition seront publiées à son lancement.</p>
        ),
    },
    {
      id: 'inscription',
      titre: 'Comment s’inscrire',
      contenu: (
        <>
          <p>
            L’inscription est <strong>gratuite</strong>. Elle se fait en envoyant sur WhatsApp une
            vidéo de vente de trois minutes au maximum, accompagnée d’une pièce d’identité valide et
            de l’acceptation des présentes conditions.
          </p>
          <p>
            <Link href="/candidater" className="font-bold text-rose-600 underline">
              Voir la marche à suivre
            </Link>
          </p>
        </>
      ),
    },
    {
      id: 'image',
      titre: 'Droit à l’image et publication',
      contenu: (
        <p>
          Chaque candidate retenue signe un consentement distinct pour la publication de son nom et
          de sa photo, de sa vidéo de vente, de son niveau d’études et de son chiffre d’affaires. Un
          consentement refusé fait disparaître l’information du site. Le consentement peut être
          retiré à tout moment, pour l’avenir.
        </p>
      ),
    },
    {
      id: 'engagements',
      titre: 'Engagements de la candidate',
      contenu: (
        <p>
          Participer aux étapes auxquelles elle est qualifiée, vendre des produits réels, respecter
          les règles de chaque épreuve, et s’abstenir de toute manœuvre visant à fausser le vote du
          public.
        </p>
      ),
    },
    {
      id: 'texte-complet',
      titre: 'Texte contractuel complet',
      contenu: (
        <p>
          <span className="rounded-champ bg-avert-50 px-s-2 py-s-1 text-avert-900">
            À fournir par Gouli &amp; Co : le contrat de participation rédigé par un juriste, qui
            fera foi en cas de litige.
          </span>
        </p>
      ),
    },
  ];

  return (
    <PageLegale
      titre="Conditions de participation"
      chapo="Les conditions pour s’inscrire à Splendide Compétition et les engagements que la participation implique."
      avertissement="Résumé provisoire établi à partir des documents de l’organisateur. Le contrat de participation rédigé par un juriste reste à fournir : c’est lui qui fera foi."
      sections={sections}
    />
  );
}
