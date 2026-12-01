import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import {
  aLeDroit,
  DUREE_SESSION_SECONDES,
  ROLES_AVEC_DEUX_FACTEURS,
  sessionAdmin,
  type Role,
} from '@/modules/admin/auth';
import {
  compteParId,
  etatChaineAudit,
  listerComptes,
  LONGUEUR_MOT_DE_PASSE,
  PHOTO_MAX_OCTETS,
  ROLES,
  secretAActiver,
  tracesDuCompte,
} from '@/modules/admin/comptes';
import { TYPES_IMAGE_ACCEPTES } from '@/lib/securite/image';
import {
  demandesNonTraitees,
  editionPilotee,
  gardeFousDesactives,
} from '@/modules/admin/tableau-de-bord';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { Onglets, type Onglet } from '@/ui/admin/Onglets';
import { PanneauProfil } from '@/ui/admin/parametres/Profil';
import { PanneauSecurite } from '@/ui/admin/parametres/Securite';
import { PanneauUtilisateurs } from '@/ui/admin/parametres/Utilisateurs';

export const metadata: Metadata = { title: 'Paramètres', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Paramètres du back-office, en trois onglets : les comptes, le sien, et
 *  l'état de la sécurité.
 *
 *  Les réglages de la compétition ne sont pas ici : ils vivent dans Éditions,
 *  là où ils s'appliquent. Cette page ne traite que des personnes qui
 *  utilisent le back-office et de ce qui protège leur accès. */
export default async function PageParametres({
  searchParams,
}: {
  searchParams: Promise<{
    onglet?: string;
    e?: string;
    ok?: string;
    /** Compte dont la fiche est ouverte sous la liste. */
    modifier?: string;
    /** Compte dont la suppression est à confirmer. */
    supprimer?: string;
  }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { onglet, e, ok, modifier, supprimer } = await searchParams;
  const peutGererComptes = aLeDroit(session.role, 'gererUtilisateurs');

  const onglets: Onglet[] = [
    ...(peutGererComptes
      ? [
          {
            cle: 'utilisateurs',
            libelle: 'Utilisateurs',
            href: '/admin/parametres?onglet=utilisateurs',
          },
        ]
      : []),
    { cle: 'profil', libelle: 'Mon profil', href: '/admin/parametres?onglet=profil' },
    { cle: 'securite', libelle: 'Sécurité', href: '/admin/parametres?onglet=securite' },
  ];
  const actif = onglets.some((o) => o.cle === onglet) ? onglet! : onglets[0].cle;

  const [pilotee, demandes, comptes, moi] = await Promise.all([
    editionPilotee(),
    demandesNonTraitees(),
    listerComptes(),
    compteParId(session.utilisateurId),
  ]);

  // La session survit à la suppression du compte qu'elle désigne : on la ferme
  // plutôt que d'afficher une page à moitié vide.
  if (!moi) redirect('/admin/deconnexion');

  const cleEnAttente = actif === 'securite' ? await secretAActiver(session.utilisateurId) : null;

  // Les panneaux d'édition et de suppression sont des adresses : la liste
  // reste une liste, et le lien ouvert se partage ou se recharge.
  const enEdition =
    actif === 'utilisateurs' && peutGererComptes && modifier
      ? (comptes.find((c) => c.id === modifier) ?? null)
      : null;
  const cibleSuppression =
    actif === 'utilisateurs' && peutGererComptes && supprimer
      ? (comptes.find((c) => c.id === supprimer) ?? null)
      : null;
  const enSuppression =
    cibleSuppression && cibleSuppression.id !== session.utilisateurId
      ? { compte: cibleSuppression, traces: await tracesDuCompte(cibleSuppression.id) }
      : null;
  const gardeFous = pilotee ? await gardeFousDesactives(pilotee.edition.id) : [];
  const audit = actif === 'securite' ? await etatChaineAudit() : null;

  const sansSecondFacteur = comptes.filter(
    (c) =>
      !c.desactiveLe &&
      !c.deuxFacteursActif &&
      ROLES_AVEC_DEUX_FACTEURS.includes(c.role as Role),
  );

  return (
    <>
      <AdminNav
        active="parametres"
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
          titre="Paramètres"
          sousTitre="Les comptes du back-office, le vôtre, et ce qui protège les accès."
        />

        <Onglets
          actif={actif}
          onglets={onglets}
          etiquette="Sections des paramètres"
        />

        {/* Les messages arrivent déjà décodés : ne jamais les redécoder, un
            « % » dans le texte ferait planter la page. */}
        {e && (
          <p role="alert" className="mt-s-6 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
            {e}
          </p>
        )}
        {ok && (
          <p className="mt-s-6 rounded-champ bg-succes-50 p-s-4 text-succes-900">{ok}</p>
        )}

        {actif === 'utilisateurs' && (
          <PanneauUtilisateurs
            comptes={comptes}
            moiId={session.utilisateurId}
            peutGerer={peutGererComptes}
            roles={ROLES}
            longueurMotDePasse={LONGUEUR_MOT_DE_PASSE}
            enEdition={enEdition}
            enSuppression={enSuppression}
          />
        )}

        {actif === 'profil' && (
          <PanneauProfil
            compte={moi}
            roleLibelle={ROLES.find((r) => r.cle === moi.role)?.libelle ?? moi.role}
            photoMaxOctets={PHOTO_MAX_OCTETS}
            typesPhoto={TYPES_IMAGE_ACCEPTES}
          />
        )}

        {actif === 'securite' && audit && (
          <PanneauSecurite
            compte={moi}
            secondFacteurAttendu={ROLES_AVEC_DEUX_FACTEURS.includes(moi.role)}
            cleEnAttente={cleEnAttente}
            gardeFous={gardeFous}
            sansSecondFacteur={sansSecondFacteur}
            audit={audit}
            peutVerifier={aLeDroit(session.role, 'voirJournal')}
            dureeSessionHeures={Math.round(DUREE_SESSION_SECONDES / 3600)}
            longueurMotDePasse={LONGUEUR_MOT_DE_PASSE}
          />
        )}
      </div>
    </>
  );
}
