import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { TYPES_IMAGE_ACCEPTES } from '@/lib/securite/image';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import {
  listerPartenaires,
  LOGO_MAX_OCTETS,
  TYPES_PARTENAIRE,
} from '@/modules/admin/partenaires';
import { demandesNonTraitees, editionPilotee } from '@/modules/admin/tableau-de-bord';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { PanneauPartenaires } from '@/ui/admin/Partenaires';

export const metadata: Metadata = { title: 'Partenaires', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Partenaires : une seule liste, affichée partout sur le site.
 *
 *  L'écran n'a qu'une adresse ; la fiche d'un partenaire et la confirmation de
 *  suppression s'ouvrent par `?modifier=` et `?supprimer=`, comme ailleurs.
 *  Tout fonctionne sans JavaScript. */
export default async function PagePartenaires({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; ok?: string; modifier?: string; supprimer?: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { e, ok, modifier, supprimer } = await searchParams;
  const peutGerer = aLeDroit(session.role, 'gererContenus');

  const [pilotee, demandes, liste] = await Promise.all([
    editionPilotee(),
    demandesNonTraitees(),
    listerPartenaires(),
  ]);

  const enEdition = peutGerer && modifier ? (liste.find((p) => p.id === modifier) ?? null) : null;
  const enSuppression =
    peutGerer && supprimer ? (liste.find((p) => p.id === supprimer) ?? null) : null;

  return (
    <>
      <AdminNav
        active="partenaires"
        edition={{
          annee: pilotee?.edition.annee ?? new Date().getUTCFullYear(),
          regionHonneur: pilotee?.edition.regionHonneur ?? null,
          phase: pilotee?.edition.phaseCourante ?? 'competition_en_cours',
        }}
        utilisateur={session}
        compteurs={{ demandes }}
      />

      <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
        <TitreAdmin
          titre="Partenaires"
          sousTitre="Une seule liste, la même sur tout le site. Toute modification est visible aussitôt."
        />

        {/* Les messages arrivent déjà décodés : ne jamais les redécoder. */}
        {e && (
          <p role="alert" className="mt-s-6 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
            {e}
          </p>
        )}
        {ok && <p className="mt-s-6 rounded-champ bg-succes-50 p-s-4 text-succes-900">{ok}</p>}

        <PanneauPartenaires
          liste={liste}
          types={TYPES_PARTENAIRE}
          peutGerer={peutGerer}
          logoMaxOctets={LOGO_MAX_OCTETS}
          typesImage={TYPES_IMAGE_ACCEPTES}
          enEdition={enEdition}
          enSuppression={enSuppression}
        />
      </div>
    </>
  );
}
