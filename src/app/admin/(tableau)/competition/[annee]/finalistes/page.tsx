import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import {
  categoriesDe,
  competitionParAnnee,
  finalistesDe,
  type FinalisteAdmin,
} from '@/modules/admin/competitions';
import { EtapesAssistant } from '@/ui/admin/EtapesAssistant';
import { OngletsCompetition } from '@/ui/admin/OngletsCompetition';
import { Bouton, LienBouton } from '@/ui/primitives/Button';
import { BadgeEtat } from '@/ui/primitives/Badge';

export const dynamic = 'force-dynamic';

/** L'onglet Finalistes : une grille de cartes, et trois gestes.
 *
 *  Modifier et retirer sont des **adresses** (`?modifier=<id>`), pas des
 *  fenêtres JavaScript : la liste reste une liste, l'écran marche sans script,
 *  et un refus réaffiche la fiche sur la bonne finaliste. */

const MESSAGES_FINALISTE: Record<string, string> = {
  ajout: 'Finaliste ajoutée.',
  maj: 'Modifications enregistrées.',
  retrait: 'Finaliste retirée.',
};

type Props = {
  params: Promise<{ annee: string }>;
  searchParams: Promise<{
    modifier?: string;
    retirer?: string;
    ok?: string;
    e?: string;
    /** Présent quand on arrive par l'assistant de création : l'écran affiche
     *  alors le fil des trois étapes et le bouton qui mène à la vérification. */
    assistant?: string;
  }>;
};

function Carte({ f, annee }: { f: FinalisteAdmin; annee: number }) {
  return (
    <li className="flex flex-col rounded-champ border border-gris-200 bg-white p-s-4 shadow-carte">
      <div className="flex items-start justify-between gap-s-3">
        <div className="min-w-0">
          <p className="surtitre text-gris-500">n° {f.numero}</p>
          <h3 className="mt-s-1 font-display text-titre-m">
            {f.prenom} {f.nom}
          </h3>
          <p className="mt-s-1 text-petit text-gris-600">{f.categorie ?? 'Sans catégorie'}</p>
        </div>
        {!f.publiee && <BadgeEtat ton="avert">Non publiée</BadgeEtat>}
      </div>

      {f.activite && <p className="mt-s-3 text-petit text-gris-700">{f.activite}</p>}

      <dl className="mt-s-4 flex gap-s-5 text-petit">
        <div>
          <dt className="text-gris-500">Voix</dt>
          <dd className="font-bold">{f.votes.toLocaleString('fr-FR')}</dd>
        </div>
        <div>
          <dt className="text-gris-500">Note du jury</dt>
          <dd className="font-bold">{f.noteJurySur20 === null ? '—' : `${f.noteJurySur20} / 20`}</dd>
        </div>
        <div>
          <dt className="text-gris-500">Vidéo</dt>
          <dd className="font-bold">{f.videoRef ? 'Oui' : '—'}</dd>
        </div>
      </dl>

      <div className="mt-s-5 flex-1" />

      <div className="flex flex-wrap gap-s-2">
        <LienBouton
          href={`/admin/competition/${annee}/finalistes?modifier=${f.participationId}`}
          taille="compact"
          variante="secondaire"
        >
          Modifier
        </LienBouton>
        <LienBouton
          href={`/admin/competition/${annee}/finalistes?retirer=${f.participationId}`}
          taille="compact"
          variante="danger"
        >
          Retirer
        </LienBouton>
      </div>
    </li>
  );
}

export default async function Finalistes({ params, searchParams }: Props) {
  const { annee } = await params;
  const { modifier, retirer, ok, e, assistant } = await searchParams;

  const competition = await competitionParAnnee(Number(annee));
  if (!competition) notFound();

  const [finalistes, categories] = await Promise.all([
    finalistesDe(competition.id),
    categoriesDe(competition.id),
  ]);

  const enEdition = modifier ? finalistes.find((f) => f.participationId === modifier) : undefined;
  const aRetirer = retirer ? finalistes.find((f) => f.participationId === retirer) : undefined;
  const base = `/admin/competition/${competition.annee}/finalistes`;

  return (
    <>
      {assistant ? (
        <EtapesAssistant active={2} />
      ) : (
        <OngletsCompetition annee={competition.annee} actif="finalistes" />
      )}

      <div className="mt-s-8 flex flex-wrap items-start justify-between gap-s-4">
        <div>
          <h2 className="font-display text-titre-l">Finalistes</h2>
          <p className="mt-s-2 text-petit text-gris-600">
            {finalistes.length === 0
              ? 'Aucune finaliste pour l’instant.'
              : `${finalistes.length} finaliste${finalistes.length > 1 ? 's' : ''}.`}
          </p>
        </div>
        <LienBouton href={`${base}?modifier=nouvelle`} taille="compact">
          <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
          Ajouter une finaliste
        </LienBouton>
      </div>

      {ok && (
        <p role="status" className="mt-s-5 rounded-champ bg-succes-50 p-s-4 font-bold text-succes-900">
          {/* Les actions sur les finalistes renvoient un code court ; les
              autres (mise en ligne, retrait) renvoient leur phrase. Sans ce
              repli, un message inconnu s'affichait comme « Finaliste
              retirée », ce qui était faux et inquiétant. */}
          {MESSAGES_FINALISTE[ok] ?? ok}
        </p>
      )}
      {e && (
        <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-4 font-bold text-alerte-900">
          {e}
        </p>
      )}

      {/* Retirer : une confirmation, parce que c'est irréversible. */}
      {aRetirer && (
        <section
          aria-label={`Retirer ${aRetirer.prenom} ${aRetirer.nom}`}
          className="mt-s-6 rounded-champ border-2 border-alerte bg-alerte-50 p-s-5"
        >
          <h3 className="font-bold text-alerte-900">
            Retirer {aRetirer.prenom} {aRetirer.nom} de la compétition ?
          </h3>
          <p className="mt-s-2 text-petit text-alerte-900">
            Sa fiche disparaît du site. Les {aRetirer.votes.toLocaleString('fr-FR')} voix déjà
            reçues restent en base et dans l’historique — elles ne sont jamais effacées.
          </p>
          <form
            method="post"
            action={`/admin/actions/finaliste/${aRetirer.participationId}/retirer`}
            className="mt-s-4 flex flex-wrap gap-s-3"
          >
            <Bouton type="submit" taille="compact" variante="danger">
              Retirer
            </Bouton>
            <LienBouton href={base} taille="compact" variante="secondaire">
              Annuler
            </LienBouton>
          </form>
        </section>
      )}

      {/* Ajouter ou modifier : une fiche sous la liste, pas une fenêtre. */}
      {(enEdition || modifier === 'nouvelle') && (
        <section
          aria-label={enEdition ? `Modifier ${enEdition.prenom} ${enEdition.nom}` : 'Ajouter une finaliste'}
          className="mt-s-6 rounded-champ border border-gris-200 bg-white p-s-5 shadow-carte"
        >
          <h3 className="font-display text-titre-m">
            {enEdition ? `Modifier ${enEdition.prenom} ${enEdition.nom}` : 'Ajouter une finaliste'}
          </h3>

          <form
            method="post"
            action={
              enEdition
                ? `/admin/actions/finaliste/${enEdition.participationId}`
                : `/admin/actions/finaliste/nouvelle/${competition.annee}`
            }
            encType="multipart/form-data"
            className="mt-s-5 grid gap-s-5 md:grid-cols-2"
          >
            <div>
              <label htmlFor="prenom" className="block font-bold">
                Prénom
              </label>
              <input
                id="prenom"
                name="prenom"
                required
                maxLength={80}
                defaultValue={enEdition?.prenom ?? ''}
                className="mt-s-2 min-h-cible w-full rounded-champ border border-gris-300 px-s-3"
              />
            </div>

            <div>
              <label htmlFor="nom" className="block font-bold">
                Nom
              </label>
              <input
                id="nom"
                name="nom"
                required
                maxLength={80}
                defaultValue={enEdition?.nom ?? ''}
                className="mt-s-2 min-h-cible w-full rounded-champ border border-gris-300 px-s-3"
              />
            </div>

            <div>
              <label htmlFor="categorieId" className="block font-bold">
                Catégorie
              </label>
              <select
                id="categorieId"
                name="categorieId"
                required
                defaultValue={enEdition?.categorieId ?? ''}
                className="mt-s-2 min-h-cible w-full rounded-champ border border-gris-300 px-s-3"
              >
                <option value="">Choisir…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="videoRef" className="block font-bold">
                Lien de la vidéo de vente
              </label>
              <input
                id="videoRef"
                name="videoRef"
                type="url"
                inputMode="url"
                maxLength={300}
                placeholder="YouTube, Facebook ou TikTok"
                defaultValue={enEdition?.videoRef ?? ''}
                className="mt-s-2 min-h-cible w-full rounded-champ border border-gris-300 px-s-3"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="presentation" className="block font-bold">
                Présentation courte
              </label>
              <textarea
                id="presentation"
                name="presentation"
                rows={3}
                maxLength={300}
                defaultValue={enEdition?.presentation ?? ''}
                className="mt-s-2 w-full rounded-champ border border-gris-300 p-s-3"
              />
              <p className="mt-s-1 text-petit text-gris-600">300 caractères au maximum.</p>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="photo" className="block font-bold">
                Photo
              </label>
              <input
                id="photo"
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="mt-s-2 min-h-cible w-full rounded-champ border border-gris-300 px-s-3 py-s-2"
              />
              <p className="mt-s-1 text-petit text-gris-600">
                JPEG, PNG ou WebP. Elle est recadrée automatiquement au format de la fiche.
              </p>
            </div>

            <div className="md:col-span-2 flex flex-wrap gap-s-3">
              <Bouton type="submit" taille="compact">
                Enregistrer
              </Bouton>
              <LienBouton href={base} taille="compact" variante="secondaire">
                Annuler
              </LienBouton>
            </div>
          </form>
        </section>
      )}

      {finalistes.length === 0 ? (
        <div className="mt-s-8 rounded-champ border-2 border-dashed border-gris-300 p-s-10 text-center">
          <p className="font-display text-titre-l">Aucune finaliste</p>
          <p className="mt-s-2 text-gris-600">Ajoutez la première.</p>
        </div>
      ) : (
        <ul className="mt-s-8 grid gap-s-5 md:grid-cols-2 xl:grid-cols-3">
          {finalistes.map((f) => (
            <Carte key={f.participationId} f={f} annee={competition.annee} />
          ))}
        </ul>
      )}

      {assistant && (
        <div className="mt-s-8 rounded-champ border border-gris-200 bg-gris-50 p-s-5">
          <p className="text-petit text-gris-700">
            Tout est déjà enregistré. Vous pouvez quitter et reprendre cette compétition à tout
            moment depuis l’accueil.
          </p>
          <LienBouton
            href={`/admin/competition/${competition.annee}/verifier`}
            taille="compact"
            className="mt-s-4"
          >
            Continuer vers la vérification
          </LienBouton>
        </div>
      )}

      <p className="mt-s-8 text-petit text-gris-600">
        L’ordre d’affichage suit le numéro de chaque finaliste.{' '}
        <Link href={`/edition/${competition.annee}/finalistes`} className="font-bold text-rose-600 underline">
          Voir la page publique
        </Link>
      </p>

      {/* Retirer du site : les pages de cette édition disparaissent, et des
          gens ont peut-être partagé leurs liens. D'où le mot à écrire. */}
      {competition.estPubliee && !competition.resultatsPubliesLe && (
        <section
          aria-label="Retirer du site"
          className="mt-s-10 rounded-champ border border-gris-200 bg-gris-50 p-s-5"
        >
          <h3 className="font-bold">Retirer du site</h3>
          <p className="mt-s-2 text-petit text-gris-600">
            Les pages de cette compétition cessent d’être accessibles, y compris les fiches déjà
            partagées. Rien n’est effacé : la remettre en ligne suffit.
          </p>
          <form
            method="post"
            action={`/admin/actions/competition/${competition.annee}/en-ligne`}
            className="mt-s-4 flex flex-wrap items-end gap-s-3"
          >
            <input type="hidden" name="action" value="retirer" />
            <div>
              <label htmlFor="retrait" className="block font-bold">
                Saisissez RETIRER
              </label>
              <input
                id="retrait"
                name="confirmation"
                required
                autoComplete="off"
                className="mt-s-2 min-h-cible w-[200px] rounded-champ border border-gris-300 px-s-3"
              />
            </div>
            <Bouton type="submit" taille="compact" variante="danger">
              Retirer du site
            </Bouton>
          </form>
        </section>
      )}
    </>
  );
}
