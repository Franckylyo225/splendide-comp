import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { listeANoter, jureParId } from '@/modules/jury/service';
import { AdminNav } from '@/ui/admin/AdminNav';
import { EnTeteCompetition } from '@/ui/admin/EnTeteCompetition';
import { TitreAdmin } from '@/ui/admin/AdminNav';
import { BadgeEtat } from '@/ui/primitives/Badge';
import { demandesNonTraitees, editionPilotee } from '@/modules/admin/tableau-de-bord';

export const metadata: Metadata = { title: 'Notes du jury', robots: { index: false } };
export const dynamic = 'force-dynamic';

const COULEUR_ETAT: Record<string, 'neutre' | 'succes' | 'avert'> = {
  a_noter: 'neutre',
  brouillon: 'avert',
  validee: 'succes',
  verrouillee: 'neutre',
};

const LIBELLE_ETAT: Record<string, string> = {
  a_noter: 'À noter',
  brouillon: 'Brouillon',
  validee: 'Validée',
  verrouillee: 'Verrouillée',
};

export default async function PageNoterJure({
  params,
}: {
  params: Promise<{ jureId: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'gererJury')) redirect('/admin?e=droit');

  const { jureId } = await params;
  const jure = await jureParId(jureId);
  if (!jure) redirect('/admin/competition/jury');

  const pilotee = await editionPilotee();
  if (!pilotee) redirect('/admin');

  const [finalistes, demandes] = await Promise.all([
    listeANoter(jureId),
    demandesNonTraitees(),
  ]);

  return (
    <>
      <AdminNav
        active="competition"
        edition={{
          annee: pilotee.edition.annee,
          regionHonneur: pilotee.edition.regionHonneur,
          phase: pilotee.edition.phaseCourante,
        }}
        utilisateur={session}
        compteurs={{ demandes }}
      />

      <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
        <EnTeteCompetition actif="jury" />
        <TitreAdmin
          titre={`Notes de ${jure.nom}`}
          sousTitre={`${finalistes.length} finaliste(s) à noter`}
        />

        <p className="mt-s-4">
          <Link href="/admin/competition/jury" className="font-bold text-rose-600 underline">
            ← Retour au jury
          </Link>
        </p>

        <ul className="mt-s-8 grid gap-s-3">
          {finalistes.map((f) => (
            <li key={f.participationId}>
              <Link
                href={`/admin/competition/jury/noter/${jureId}/${f.participationId}`}
                className="flex items-center justify-between rounded-bloc border border-gris-200 bg-white p-s-4 hover:border-noir"
              >
                <div>
                  <p className="font-bold">
                    {f.numero}. {f.prenom} {f.nom}
                  </p>
                  <p className="text-petit text-gris-600">
                    {f.categorie}
                    {f.zone ? ` · ${f.zone}` : ''}
                  </p>
                </div>
                <BadgeEtat ton={COULEUR_ETAT[f.etat] ?? 'neutre'}>
                  {LIBELLE_ETAT[f.etat] ?? f.etat}
                </BadgeEtat>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
