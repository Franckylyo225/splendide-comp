import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { sessionAdmin } from '@/modules/admin/auth';
import { anneeProposee, editionPrecedente } from '@/modules/admin/nouvelle-edition';
import { AdminNav } from '@/ui/admin/AdminNav';
import { EtapesAssistant } from '@/ui/admin/EtapesAssistant';
import { Bouton } from '@/ui/primitives/Button';

export const dynamic = 'force-dynamic';

/** Étape 1 de l'assistant : les infos.
 *
 *  Trois étapes, et la compétition est enregistrée **dès la première** : c'est
 *  ce qui permet de quitter et de reprendre. Les étapes 2 et 3 travaillent
 *  donc sur une édition qui existe déjà, en brouillon, et chaque geste y est
 *  immédiatement sauvegardé. Il n'y a pas de « brouillon de brouillon » à
 *  gérer, ni d'état à garder en session.
 */
export default async function NouvelleCompetition({
  searchParams,
}: {
  searchParams: Promise<{
    e?: string;
    libelle?: string;
    annee?: string;
    ouverture?: string;
    fermeture?: string;
    partPublic?: string;
    partJury?: string;
    description?: string;
    reprendre?: string;
  }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  // Les valeurs renvoyées par un refus reprennent la main sur les propositions :
  // on réaffiche ce que la personne avait tapé, pas le formulaire vierge.
  const saisie = await searchParams;
  const e = saisie.e;
  const [anneeProposition, precedente] = await Promise.all([anneeProposee(), editionPrecedente()]);
  const annee = saisie.annee ? Number(saisie.annee) : anneeProposition;

  const CHAMP = 'mt-s-2 min-h-cible w-full rounded-champ border border-gris-300 px-s-3';

  return (
    <>
      <AdminNav active="competitions" utilisateur={session} />

      <main className="min-w-0 flex-1 p-s-5 md:p-s-8">
        <Link
          href="/admin"
          className="inline-flex min-h-cible items-center gap-s-2 font-bold text-gris-600 hover:text-noir"
        >
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          Toutes les compétitions
        </Link>

        <h1 className="mt-s-3 font-display text-display-s">Nouvelle compétition</h1>
        <EtapesAssistant active={1} />

        {e && (
          <p role="alert" className="mt-s-6 rounded-champ bg-alerte-50 p-s-4 font-bold text-alerte-900">
            {e}
          </p>
        )}

        <form
          method="post"
          action="/admin/actions/competition/creer"
          className="mt-s-8 max-w-[720px]"
        >
          <div className="grid gap-s-5 md:grid-cols-2">
            <div>
              <label htmlFor="libelle" className="block font-bold">
                Nom de la compétition
              </label>
              <input
                id="libelle"
                name="libelle"
                maxLength={120}
                defaultValue={saisie.libelle ?? `Édition ${annee}`}
                className={CHAMP}
              />
            </div>

            <div>
              <label htmlFor="annee" className="block font-bold">
                Année
              </label>
              <input
                id="annee"
                name="annee"
                type="number"
                min={2024}
                max={2100}
                required
                defaultValue={annee}
                className={CHAMP}
              />
            </div>

            <div>
              <label htmlFor="ouverture" className="block font-bold">
                Ouverture des votes
              </label>
              <input
                id="ouverture"
                name="ouverture"
                type="datetime-local"
                defaultValue={saisie.ouverture ?? ''}
                className={CHAMP}
              />
              <p className="mt-s-1 text-petit text-gris-600">
                Les votes s’ouvriront seuls à cette date. Vous pourrez aussi les ouvrir à la main.
              </p>
            </div>

            <div>
              <label htmlFor="fermeture" className="block font-bold">
                Fermeture des votes
              </label>
              <input
                id="fermeture"
                name="fermeture"
                type="datetime-local"
                defaultValue={saisie.fermeture ?? ''}
                className={CHAMP}
              />
            </div>

            <div>
              <label htmlFor="partPublic" className="block font-bold">
                Part du public (%)
              </label>
              <input
                id="partPublic"
                name="partPublic"
                type="number"
                min={0}
                max={100}
                required
                defaultValue={saisie.partPublic ?? 50}
                className={CHAMP}
              />
            </div>

            <div>
              <label htmlFor="partJury" className="block font-bold">
                Part du jury (%)
              </label>
              <input
                id="partJury"
                name="partJury"
                type="number"
                min={0}
                max={100}
                required
                defaultValue={saisie.partJury ?? 50}
                className={CHAMP}
              />
              <p className="mt-s-1 text-petit text-gris-600">
                Les deux parts doivent faire 100 % ensemble.
              </p>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="description" className="block font-bold">
                Description (facultatif)
              </label>
              <textarea
                id="description"
                name="description"
                rows={4}
                defaultValue={saisie.description ?? ''}
                className="mt-s-2 w-full rounded-champ border border-gris-300 p-s-3"
                placeholder="Zones, étapes, région à l’honneur… en texte libre."
              />
            </div>
          </div>

          {precedente && (
            <div className="mt-s-6 rounded-champ border border-gris-200 bg-gris-50 p-s-4">
              <label htmlFor="reprendre" className="flex items-start gap-s-3">
                <input
                  id="reprendre"
                  name="reprendre"
                  type="checkbox"
                  defaultChecked={saisie.e ? saisie.reprendre === 'on' : true}
                  className="mt-s-1 size-5 shrink-0"
                />
                <span>
                  <span className="font-bold">
                    Reprendre les catégories et les prix de l’édition {precedente.annee}
                  </span>
                  <span className="block text-petit text-gris-600">
                    Les montants sont recopiés tels quels, à vous de les confirmer. Les dates, les
                    finalistes, les notes et les votes ne sont jamais repris.
                  </span>
                </span>
              </label>
            </div>
          )}

          <Bouton type="submit" className="mt-s-8">
            Enregistrer et continuer
          </Bouton>
        </form>
      </main>
    </>
  );
}
