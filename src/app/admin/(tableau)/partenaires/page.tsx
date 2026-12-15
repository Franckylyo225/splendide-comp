import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Plus } from 'lucide-react';
import { TYPES_IMAGE_ACCEPTES } from '@/lib/securite/image';
import { sessionAdmin } from '@/modules/admin/auth';
import {
  listerPartenaires,
  LOGO_MAX_OCTETS,
  TYPES_PARTENAIRE,
} from '@/modules/admin/partenaires';
import { demandesNonTraitees } from '@/modules/admin/tableau-de-bord';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { PanneauPartenaires } from '@/ui/admin/Partenaires';
import { LienBouton } from '@/ui/primitives/Button';

export const metadata: Metadata = { title: 'Partenaires', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Partenaires : une seule liste, affichée partout sur le site.
 *
 *  L'écran n'a qu'une adresse ; l'ajout, la fiche d'un partenaire et la
 *  confirmation de suppression s'ouvrent par `?ajouter=1`, `?modifier=` et
 *  `?supprimer=`, comme ailleurs. Ils sont présentés en tiroir et en modale,
 *  mais restent des adresses : tout fonctionne sans JavaScript. */
export default async function PagePartenaires({
  searchParams,
}: {
  searchParams: Promise<{
    e?: string;
    ok?: string;
    ajouter?: string;
    modifier?: string;
    supprimer?: string;
  }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { e, ok, ajouter, modifier, supprimer } = await searchParams;
  const peutGerer = true;

  const [, liste] = await Promise.all([demandesNonTraitees(), listerPartenaires()]);

  const enEdition = peutGerer && modifier ? (liste.find((p) => p.id === modifier) ?? null) : null;
  const enSuppression =
    peutGerer && supprimer ? (liste.find((p) => p.id === supprimer) ?? null) : null;
  const enAjout = peutGerer && ajouter === '1' && !enEdition && !enSuppression;

  // Un panneau ouvert couvre la page : le refus doit s'afficher **dedans**,
  // sinon le voile le cache et la personne voit son formulaire revenir sans
  // savoir pourquoi.
  const panneauOuvert = enAjout || Boolean(enEdition) || Boolean(enSuppression);

  return (
    <>
      <AdminNav active="partenaires" utilisateur={session} />

      <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
        <TitreAdmin
          titre="Partenaires"
          sousTitre="Une seule liste, la même sur tout le site. Toute modification est visible aussitôt."
          action={
            <LienBouton href="/admin/partenaires?ajouter=1" taille="compact">
              <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
              Nouveau partenaire
            </LienBouton>
          }
        />

        {/* Les messages arrivent déjà décodés : ne jamais les redécoder. */}
        {e && !panneauOuvert && (
          <p role="alert" className="mt-s-6 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
            {e}
          </p>
        )}
        {/* `role="status"` comme sur les six autres écrans du back-office :
            sans lui, « « X » supprimé » s'affiche mais n'est jamais annoncé,
            et une personne au lecteur d'écran ne sait pas si son action a
            abouti. */}
        {ok && (
          <p role="status" className="mt-s-6 rounded-champ bg-succes-50 p-s-4 text-succes-900">
            {ok}
          </p>
        )}

        <PanneauPartenaires
          liste={liste}
          types={TYPES_PARTENAIRE}
          peutGerer={peutGerer}
          logoMaxOctets={LOGO_MAX_OCTETS}
          typesImage={TYPES_IMAGE_ACCEPTES}
          enAjout={enAjout}
          enEdition={enEdition}
          enSuppression={enSuppression}
          refus={panneauOuvert ? (e ?? null) : null}
        />
      </div>
    </>
  );
}
