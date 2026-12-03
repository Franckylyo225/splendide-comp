import { MODES } from '@/modules/admin/prix';
import { Bouton, LienBouton } from '@/ui/primitives/Button';
import { BadgeEtat } from '@/ui/primitives/Badge';

const CHAMP = 'mt-s-2 min-h-cible w-full rounded-champ border border-gris-300 px-s-3';

export type PrixAffiche = {
  id: string;
  nom: string;
  montantFcfa: number | null;
  modeAttribution: string;
  categorieId: string | null;
  laureateChoisieId: string | null;
  description: string | null;
  categorie: string | null;
  laureates: { participationId: string; prenom: string; nom: string; scoreFinal: number }[];
};

function formaterMontant(montant: number | null): string {
  if (montant === null) return 'Montant à confirmer';
  return `${montant.toLocaleString('fr-FR')} FCFA`;
}

/** Les prix d'une compétition, et qui les reçoit.
 *
 *  Modifier et supprimer sont des **adresses** (`?prix=`, `?supprimerPrix=`),
 *  comme partout ailleurs dans ce back-office : la liste reste une liste,
 *  l'écran marche sans script, et un refus réaffiche la fiche sur le bon prix.
 */
export function PanneauPrix({
  base,
  prix,
  enSuppression,
  gele,
}: {
  base: string;
  prix: PrixAffiche[];
  enSuppression: PrixAffiche | null;
  /** Vrai dès que les résultats sont proclamés : plus rien ne bouge. */
  gele: boolean;
}) {
  return (
    // Nommée, donc atteignable : « Prix spécial du mérite » apparaît aussi
    // dans la liste des conditions à remplir, plus bas.
    <section aria-label="Prix de la compétition" className="mt-s-10">
      <div className="flex flex-wrap items-start justify-between gap-s-4">
        <div>
          <h3 className="font-bold">Prix</h3>
          <p className="mt-s-2 text-petit text-gris-600">
            {prix.length === 0
              ? 'Aucun prix pour l’instant.'
              : `${prix.length} prix. La colonne « Lauréate » est calculée, sauf en choix manuel.`}
          </p>
        </div>
        {!gele && (
          <LienBouton href={`${base}?prix=nouveau`} taille="compact" variante="secondaire">
            Ajouter un prix
          </LienBouton>
        )}
      </div>

      {prix.length === 0 ? (
        <p className="mt-s-5 rounded-champ border-2 border-dashed border-gris-300 p-s-8 text-center text-gris-600">
          Ajoutez au moins un prix : sans prix, il n’y a rien à proclamer.
        </p>
      ) : (
        <ul className="mt-s-5 grid gap-s-4 md:grid-cols-2">
          {prix.map((p) => {
            const mode = MODES.find((m) => m.cle === p.modeAttribution);
            return (
              <li
                key={p.id}
                className="rounded-champ border border-gris-200 bg-white p-s-4 shadow-carte"
              >
                <div className="flex flex-wrap items-start justify-between gap-s-3">
                  <div className="min-w-0">
                    <h4 className="font-display text-titre-m">{p.nom}</h4>
                    <p className="mt-s-1 font-bold text-rose-600">{formaterMontant(p.montantFcfa)}</p>
                  </div>
                  <BadgeEtat>{mode?.libelle ?? p.modeAttribution}</BadgeEtat>
                </div>

                {p.categorie && (
                  <p className="mt-s-2 text-petit text-gris-600">Catégorie : {p.categorie}</p>
                )}
                {p.description && <p className="mt-s-2 text-petit text-gris-700">{p.description}</p>}

                <dl className="mt-s-4 text-petit">
                  <dt className="text-gris-500">Lauréate</dt>
                  <dd className="mt-s-1 font-bold">
                    {p.laureates.length === 0 ? (
                      <span className="text-avert-900">À déterminer</span>
                    ) : (
                      p.laureates
                        .map((l) => `${l.prenom} ${l.nom} (${l.scoreFinal}/20)`)
                        .join(', ')
                    )}
                  </dd>
                </dl>

                {!gele && (
                  <div className="mt-s-4 flex flex-wrap gap-s-2">
                    <LienBouton href={`${base}?prix=${p.id}`} taille="compact" variante="secondaire">
                      Modifier
                    </LienBouton>
                    <LienBouton
                      href={`${base}?supprimerPrix=${p.id}`}
                      taille="compact"
                      variante="danger"
                    >
                      Supprimer
                    </LienBouton>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {enSuppression && (
        <section
          aria-label={`Supprimer ${enSuppression.nom}`}
          className="mt-s-6 rounded-champ border-2 border-alerte bg-alerte-50 p-s-5"
        >
          <h4 className="font-bold text-alerte-900">Supprimer « {enSuppression.nom} » ?</h4>
          <form
            method="post"
            action={`/admin/actions/prix/${enSuppression.id}/supprimer`}
            className="mt-s-4 flex flex-wrap gap-s-3"
          >
            <Bouton type="submit" taille="compact" variante="danger">
              Supprimer
            </Bouton>
            <LienBouton href={base} taille="compact" variante="secondaire">
              Annuler
            </LienBouton>
          </form>
        </section>
      )}

    </section>
  );
}

/** La fiche d'ajout ou de modification d'un prix. */
export function FichePrix({
  base,
  prix,
  categories,
  finalistes,
}: {
  base: string;
  prix: PrixAffiche | null;
  categories: { id: string; nom: string }[];
  finalistes: { participationId: string; prenom: string; nom: string; numero: number }[];
}) {
  const titre = prix ? `Modifier ${prix.nom}` : 'Ajouter un prix';

  return (
    <section
      aria-label={titre}
      className="mt-s-6 rounded-champ border border-gris-200 bg-white p-s-5 shadow-carte"
    >
      <h4 className="font-display text-titre-m">{titre}</h4>

      <form
        method="post"
        action={prix ? `/admin/actions/prix/${prix.id}` : `${chemin(base)}`}
        className="mt-s-5 grid gap-s-5 md:grid-cols-2"
      >
        <div>
          <label htmlFor="prix-nom" className="block font-bold">
            Nom du prix
          </label>
          <input
            id="prix-nom"
            name="nom"
            required
            maxLength={120}
            defaultValue={prix?.nom ?? ''}
            className={CHAMP}
          />
        </div>

        <div>
          <label htmlFor="prix-montant" className="block font-bold">
            Montant (FCFA)
          </label>
          <input
            id="prix-montant"
            name="montantFcfa"
            inputMode="numeric"
            defaultValue={prix?.montantFcfa ?? ''}
            placeholder="1000000"
            className={CHAMP}
          />
          <p className="mt-s-1 text-petit text-gris-600">
            Laissez vide si le montant n’est pas confirmé : la fiche publique n’affichera rien
            plutôt qu’un chiffre inventé.
          </p>
        </div>

        <div>
          <label htmlFor="prix-mode" className="block font-bold">
            Mode d’attribution
          </label>
          <select
            id="prix-mode"
            name="mode"
            required
            defaultValue={prix?.modeAttribution ?? 'score_global'}
            className={CHAMP}
          >
            {MODES.map((m) => (
              <option key={m.cle} value={m.cle}>
                {m.libelle}
              </option>
            ))}
          </select>
          <ul className="mt-s-2 space-y-s-1 text-petit text-gris-600">
            {MODES.map((m) => (
              <li key={m.cle}>
                <span className="font-bold">{m.libelle}</span> — {m.detail}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <label htmlFor="prix-categorie" className="block font-bold">
            Catégorie
          </label>
          <select
            id="prix-categorie"
            name="categorieId"
            defaultValue={prix?.categorieId ?? ''}
            className={CHAMP}
          >
            <option value="">Aucune</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
          <p className="mt-s-1 text-petit text-gris-600">
            Obligatoire pour « 1re de la catégorie », ignorée pour les autres modes.
          </p>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="prix-laureate" className="block font-bold">
            Lauréate (choix manuel)
          </label>
          <select
            id="prix-laureate"
            name="laureateChoisieId"
            defaultValue={prix?.laureateChoisieId ?? ''}
            className={CHAMP}
          >
            <option value="">Personne</option>
            {finalistes.map((f) => (
              <option key={f.participationId} value={f.participationId}>
                n° {f.numero} · {f.prenom} {f.nom}
              </option>
            ))}
          </select>
          <p className="mt-s-1 text-petit text-gris-600">
            Ignorée pour les deux modes calculés.
          </p>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="prix-description" className="block font-bold">
            Description (facultatif)
          </label>
          <input
            id="prix-description"
            name="description"
            maxLength={200}
            defaultValue={prix?.description ?? ''}
            className={CHAMP}
          />
        </div>

        <div className="flex flex-wrap gap-s-3 md:col-span-2">
          <Bouton type="submit" taille="compact">
            Enregistrer
          </Bouton>
          <LienBouton href={base} taille="compact" variante="secondaire">
            Annuler
          </LienBouton>
        </div>
      </form>
    </section>
  );
}

/** L'adresse de création, déduite de celle de l'onglet. */
function chemin(base: string): string {
  const annee = base.match(/competition\/(\d+)\//)?.[1] ?? '';
  return `/admin/actions/prix/nouveau/${annee}`;
}
