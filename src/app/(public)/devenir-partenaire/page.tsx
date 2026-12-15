import type { Metadata } from 'next';
import Link from 'next/link';
import { Building2, MessageCircle, Radio, Store, Users } from 'lucide-react';
import { lienWhatsApp } from '@/lib/contact';
import { donneesAccueil } from '@/modules/edition/accueil';
import { PartnerGrid, PrizeCard, StatCard } from '@/ui/components/BlocsAccueil';
import { PageHero } from '@/ui/components/PageHero';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Devenir partenaire',
  description:
    'Associer votre marque à la première compétition commerciale féminine de Côte d’Ivoire : visibilité, engagement pour l’autonomie économique des femmes, activation terrain.',
};

/** Ce que le partenariat apporte. Quatre bénéfices, pas douze : une page qui
 *  promet tout ne promet rien. Brief §5.9. */
const APPORTS = [
  {
    icone: Radio,
    titre: 'Une visibilité qui dure une saison',
    detail:
      'Votre logo sur le site, sur les fiches des finalistes et dans les contenus de la compétition, pendant toute la durée de l’édition — pas seulement le soir de la finale.',
  },
  {
    icone: Users,
    titre: 'Un engagement lisible',
    detail:
      'L’autonomie économique des femmes, portée par des commerçantes réelles et des résultats mesurables. Une ligne RSE que vos équipes peuvent raconter sans forcer.',
  },
  {
    icone: Store,
    titre: 'Une activation sur le terrain',
    detail:
      'Les finalistes vendent pendant la compétition. Votre marque peut être présente là où la vente se fait, auprès de clientes réelles.',
  },
  {
    icone: Building2,
    titre: 'Un produit testé par des vendeuses',
    detail:
      'Des professionnelles de la vente manipulent votre offre et en parlent à leurs clientes. C’est un retour que peu de dispositifs publicitaires vous donnent.',
  },
] as const;

/** Les quatre formules. Elles reprennent exactement les quatre types de la
 *  liste des partenaires du back-office : ce que la page promet et ce que
 *  l'équipe enregistre sont la même chose.
 *
 *  Aucun montant : les contreparties sont publiques, les prix restent dans le
 *  dossier remis de la main à la main (brief, arbitrage V21). */
const FORMULES = [
  {
    cle: 'institutionnel',
    nom: 'Partenaire institutionnel',
    pour: 'Ministère, mairie, agence publique',
    contreparties: [
      'Logo dans le pied de page de tout le site, archives comprises',
      'Présence protocolaire à la cérémonie',
      'Association de votre institution aux dispositifs d’accompagnement des finalistes',
    ],
  },
  {
    cle: 'sponsor_principal',
    nom: 'Sponsor principal',
    pour: 'Une seule marque par édition',
    contreparties: [
      'Votre marque associée au nom de l’édition dans les contenus',
      'Logo en tête de la bande des partenaires, sur tout le site',
      'Prise de parole à la cérémonie et remise d’un prix',
    ],
  },
  {
    cle: 'sponsor_epreuve',
    nom: 'Sponsor d’épreuve',
    pour: 'Soutenir une étape ou un prix',
    contreparties: [
      'Un prix à votre nom, affiché au palmarès de façon définitive',
      'Logo sur la bande des partenaires',
      'Votre offre proposée aux finalistes pendant l’épreuve',
    ],
  },
  {
    cle: 'media',
    nom: 'Partenaire média',
    pour: 'Télévision, radio, presse en ligne',
    contreparties: [
      'Accès aux finalistes et au kit presse de l’édition',
      'Logo sur la bande des partenaires',
      'Diffusion croisée des temps forts de la compétition',
    ],
  },
] as const;

const SOUS_TITRE =
  'Splendide Compétition récompense des femmes qui vendent, pas des profils. Associer votre marque à cette édition, c’est soutenir une autonomie économique qui se mesure en chiffre d’affaires.';

export default async function PagePartenaire() {
  const donnees = await donneesAccueil();
  const chiffres = donnees?.chiffres ?? [];
  const partenaires = donnees?.partenaires ?? [];
  const prix = donnees?.prix ?? [];
  const annee = donnees?.edition.annee;

  const messagePour = (nom: string) =>
    lienWhatsApp(
      `Bonjour, je représente une organisation et je souhaite échanger au sujet d’un partenariat « ${nom} »${
        annee ? ` pour l’édition ${annee}` : ''
      }.`,
    );

  return (
    <>
      <PageHero
        surtitre="Partenariats"
        titre="Associez votre marque"
        accent="aux femmes qui vendent"
        sousTitre={SOUS_TITRE}
        filAriane={[{ libelle: 'Devenir partenaire' }]}
        hauteur="haute"
        photoUrl="/pages/ceremonie-certificats.webp"
        photoAttendue="Mur de presse aux logos des partenaires, lauréates et officiels devant, soirée de cérémonie."
        action={{
          libelle: 'Parler à l’équipe',
          href: lienWhatsApp(
            'Bonjour, je souhaite échanger au sujet d’un partenariat avec Splendide Compétition.',
          ),
          ton: 'wa' as const,
        }}
        actionSecondaire={{ libelle: 'Voir les formules', href: '#formules' }}
      />

      {/* Registre sombre : c'est la page qui s'adresse aux organisations, pas
          au grand public. Les chiffres viennent de l'édition dont le palmarès
          est publié — jamais écrits dans le code. */}
      {chiffres.length > 0 && (
        <section className="bg-nuit-950 py-s-12 text-white md:py-s-16">
          <div className="conteneur">
            <p className="surtitre text-rose-300">
              Ce que la dernière édition a produit
              {donnees?.vitrine ? ` — ${donnees.vitrine.annee}` : ''}
            </p>
            <div className="mt-s-8 grid gap-s-6 sm:grid-cols-2 lg:grid-cols-4">
              {chiffres.map((c) => (
                <StatCard key={c.libelle} valeur={c.valeur} libelle={c.libelle} sombre />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Ce que le partenariat apporte */}
      <section className="conteneur py-s-12 md:py-s-16">
        <h2 className="font-display text-display-s">Ce que votre marque y gagne</h2>
        <ul className="mt-s-8 grid gap-s-6 md:grid-cols-2">
          {APPORTS.map(({ icone: Icone, titre, detail }) => (
            <li key={titre} className="rounded-bloc border-2 border-gris-200 p-s-6">
              <Icone size={28} strokeWidth={2} aria-hidden="true" className="text-rose-600" />
              <h3 className="mt-s-3 text-corps-l font-bold">{titre}</h3>
              <p className="text-gris-700 mt-s-2">{detail}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Les formules */}
      <section id="formules" className="bg-gris-50 py-s-12 md:py-s-16">
        <div className="conteneur">
          <h2 className="font-display text-display-s">Quatre formules</h2>
          <p className="mesure text-gris-700 mt-s-3">
            Les contreparties sont publiques ; les montants figurent dans le dossier de partenariat,
            que nous vous remettons après un premier échange. Une formule peut être adaptée :
            dites-nous ce que vous cherchez.
          </p>

          <ul className="mt-s-8 grid gap-s-6 lg:grid-cols-2">
            {FORMULES.map((f) => (
              <li
                key={f.cle}
                className="flex flex-col rounded-bloc border-2 border-gris-200 bg-white p-s-6"
              >
                <p className="surtitre text-gris-600">{f.pour}</p>
                <h3 className="text-titre-m mt-s-1 font-display">{f.nom}</h3>
                <ul className="text-gris-700 mt-s-4 flex-1 space-y-s-2">
                  {f.contreparties.map((c) => (
                    <li key={c} className="flex gap-s-2">
                      <span aria-hidden="true" className="font-bold text-rose-600">
                        —
                      </span>
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
                <a
                  href={messagePour(f.nom)}
                  data-cta
                  // Contour et non vert plein : quatre pastilles WhatsApp
                  // pleines côte à côte font un mur et mettent les quatre
                  // formules au même niveau que l'action principale du
                  // bandeau. Le vert reste à « Parler à l'équipe ».
                  className="mt-s-6 inline-flex min-h-vote items-center gap-s-2 self-start rounded-pilule border-2 border-noir px-s-6 font-bold hover:bg-noir hover:text-white"
                >
                  <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
                  Demander le dossier
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* L'édition en cours : des faits, pris en base */}
      {donnees && (
        <section className="conteneur py-s-12 md:py-s-16">
          <h2 className="font-display text-display-s">
            Ce que vous soutenez en {donnees.edition.annee}
          </h2>
          <p className="mesure text-gris-700 mt-s-3">
            {donnees.edition.libelle}
            {donnees.edition.lieuCeremonie ? `, cérémonie à ${donnees.edition.lieuCeremonie}` : ''}.
            Le classement final tient à {donnees.edition.parts.public} % de vote du public et{' '}
            {donnees.edition.parts.jury} % de note du jury :{' '}
            <Link href="/reglement-des-votes" className="font-bold text-rose-600 underline">
              le règlement est public
            </Link>
            .
          </p>

          {prix.length > 0 && (
            <ul className="mt-s-8 grid gap-s-4 md:grid-cols-2">
              {prix.map((p) => (
                <li key={p.id}>
                  <PrizeCard nom={p.nom} montantFcfa={p.montantFcfa} description={p.description} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Ceux qui sont déjà là */}
      {partenaires.length > 0 && (
        <section className="conteneur pb-s-12 md:pb-s-16">
          <h2 className="font-display text-display-s">Ils nous accompagnent</h2>
          <div className="mt-s-8">
            <PartnerGrid partenaires={partenaires} />
          </div>
        </section>
      )}
    </>
  );
}
