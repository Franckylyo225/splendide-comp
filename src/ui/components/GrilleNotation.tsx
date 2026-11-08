'use client';

import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';

export type CritereNotation = {
  id: string;
  nom: string;
  aide: string | null;
  poids: number;
  noteMax: number;
  valeur: number | null;
  commentaire: string;
};

type Props = {
  participationId: string;
  criteres: CritereNotation[];
  commentaireGlobal: string;
  /** Vrai quand les notes sont validées ou verrouillées : lecture seule. */
  figee: boolean;
};

/** Grille de notation.
 *
 *  Sans JavaScript, c'est un formulaire de boutons radio : le juré note,
 *  enregistre, valide — avec une page de confirmation avant l'irréversible.
 *  Avec JavaScript, le total se met à jour en direct, le brouillon part tout
 *  seul toutes les vingt secondes, et la confirmation devient une modale. */
export function GrilleNotation({ participationId, criteres, commentaireGlobal, figee }: Props) {
  const formulaire = useRef<HTMLFormElement>(null);
  const [valeurs, setValeurs] = useState<Record<string, number | null>>(
    Object.fromEntries(criteres.map((c) => [c.id, c.valeur])),
  );
  const [enregistreA, setEnregistreA] = useState<string | null>(null);
  /** Sans JavaScript, rien ne doit être désactivé : le serveur arbitre. On
   *  n'applique la désactivation qu'une fois la page hydratée. */
  const [hydrate, setHydrate] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [modifie, setModifie] = useState(false);

  const renseignes = criteres.filter((c) => typeof valeurs[c.id] === 'number').length;
  const complet = renseignes === criteres.length;
  const total = criteres.reduce(
    (t, c) => t + ((valeurs[c.id] ?? 0) / c.noteMax) * c.poids,
    0,
  );
  const totalMax = criteres.reduce((t, c) => t + c.poids, 0);

  useEffect(() => setHydrate(true), []);

  /** Brouillon automatique : toutes les 20 secondes si quelque chose a changé. */
  useEffect(() => {
    if (figee) return;
    const id = setInterval(() => {
      if (!modifie || !formulaire.current) return;
      const donnees = new FormData(formulaire.current);
      donnees.set('action', 'brouillon');
      fetch(`/jury/noter/${participationId}/enregistrer`, {
        method: 'POST',
        body: donnees,
        headers: { 'x-sans-redirection': '1' },
      })
        .then(() => {
          setEnregistreA(
            new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(
              new Date(),
            ),
          );
          setModifie(false);
        })
        .catch(() => {
          // Hors ligne : on retentera au prochain cycle, rien n'est perdu.
        });
    }, 20_000);
    return () => clearInterval(id);
  }, [participationId, modifie, figee]);

  return (
    <form
      ref={formulaire}
      method="post"
      action={`/jury/noter/${participationId}/enregistrer`}
      onChange={() => setModifie(true)}
      className="pb-s-28"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-s-3">
        <h2 className="font-display text-display-s">Grille de notation</h2>
        <p className="text-petit text-gris-600">
          <span className="font-bold text-noir">
            {renseignes} / {criteres.length}
          </span>{' '}
          critères · total{' '}
          <span className="font-bold text-noir">
            {total.toFixed(1).replace('.', ',')} / {totalMax}
          </span>
        </p>
      </div>

      <ol className="mt-s-5 space-y-s-4">
        {criteres.map((c) => (
          <li key={c.id} className="rounded-bloc border border-gris-200 bg-white p-s-5">
            <div className="flex flex-wrap items-baseline justify-between gap-s-2">
              <h3 className="font-bold">{c.nom}</h3>
              <span className="text-petit text-gris-600">Coefficient {c.poids}</span>
            </div>
            {c.aide && <p className="mt-s-1 text-petit text-gris-600">{c.aide}</p>}

            <fieldset className="mt-s-4" disabled={figee}>
              <legend className="sr-only">
                Note sur {c.noteMax} pour « {c.nom} »
              </legend>
              <div className="flex flex-wrap gap-s-2">
                {Array.from({ length: c.noteMax + 1 }, (_, n) => (
                  <label
                    key={n}
                    className={clsx(
                      'flex h-11 w-11 cursor-pointer items-center justify-center rounded-champ border-2 font-bold',
                      // Le bouton radio est masqué visuellement : c'est la
                      // pastille qui doit montrer le focus au clavier.
                      'has-[:focus-visible]:outline has-[:focus-visible]:outline-2',
                      'has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[color:var(--rose-600)]',
                      valeurs[c.id] === n
                        ? 'border-noir bg-noir text-white'
                        : 'border-gris-200 bg-white hover:border-noir',
                      figee && 'cursor-not-allowed opacity-70',
                    )}
                  >
                    <input
                      type="radio"
                      name={`note-${c.id}`}
                      value={n}
                      defaultChecked={c.valeur === n}
                      onChange={() => setValeurs((v) => ({ ...v, [c.id]: n }))}
                      className="sr-only"
                    />
                    {n}
                  </label>
                ))}
              </div>
            </fieldset>

            <details className="mt-s-4" open={Boolean(c.commentaire)}>
              <summary className="min-h-cible cursor-pointer text-petit font-bold text-rose-600">
                Ajouter un commentaire
              </summary>
              <textarea
                name={`commentaire-${c.id}`}
                defaultValue={c.commentaire}
                disabled={figee}
                rows={2}
                className="mt-s-2 w-full rounded-champ border-2 border-gris-200 p-s-3 outline-none focus:border-rose-600 disabled:bg-gris-50"
              />
            </details>
          </li>
        ))}
      </ol>

      <div className="mt-s-6 rounded-bloc border border-gris-200 bg-white p-s-5">
        <label htmlFor="commentaireGlobal" className="font-bold">
          Commentaire global (facultatif)
        </label>
        <textarea
          id="commentaireGlobal"
          name="commentaireGlobal"
          defaultValue={commentaireGlobal}
          disabled={figee}
          rows={3}
          placeholder="Votre impression d’ensemble…"
          className="mt-s-2 w-full rounded-champ border-2 border-gris-200 p-s-3 outline-none focus:border-rose-600 disabled:bg-gris-50"
        />
      </div>

      {!figee && (
        <>
          {/* Barre d'actions collante, comme dans la maquette */}
          <div className="fixed inset-x-0 bottom-0 border-t border-gris-200 bg-white p-s-4 shadow-collante">
            <div className="conteneur flex flex-wrap items-center justify-between gap-s-4">
              <p className="flex items-center gap-s-2 text-petit text-gris-600">
                {enregistreA && (
                  <>
                    <Check size={16} strokeWidth={2.5} className="text-succes" aria-hidden="true" />
                    Brouillon enregistré automatiquement à {enregistreA}
                  </>
                )}
              </p>

              <div className="flex flex-wrap items-center gap-s-3">
                <button
                  type="submit"
                  name="action"
                  value="brouillon"
                  className="min-h-[48px] rounded-pilule border-2 border-noir px-s-6 font-bold"
                >
                  Enregistrer le brouillon
                </button>

                <button
                  type="submit"
                  name="action"
                  value="valider"
                  disabled={hydrate && !complet}
                  onClick={(ev) => {
                    if (!hydrate || !complet) return;
                    // Avec JavaScript, on confirme dans une modale plutôt que
                    // sur une page intermédiaire.
                    ev.preventDefault();
                    setConfirmation(true);
                  }}
                  className="min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white disabled:bg-gris-200 disabled:text-gris-600"
                >
                  Valider définitivement
                </button>
              </div>
            </div>
            {!complet && (
              <p className="conteneur mt-s-2 text-right text-petit text-gris-600">
                Renseignez les {criteres.length} critères pour valider.
              </p>
            )}
          </div>

          {confirmation && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--voile-modale)] p-s-4">
              <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="titre-confirmation"
                className="w-full max-w-[460px] rounded-bloc bg-white p-s-6 shadow-modale"
              >
                <h2 id="titre-confirmation" className="font-display text-display-s">
                  Valider définitivement ?
                </h2>
                <p className="mt-s-4">
                  Vos notes pour cette finaliste seront définitives. Vous ne pourrez plus les
                  modifier.
                </p>
                <div className="mt-s-6 flex flex-wrap justify-end gap-s-3">
                  <button
                    type="button"
                    onClick={() => setConfirmation(false)}
                    className="min-h-[48px] rounded-pilule border-2 border-gris-200 px-s-6 font-bold"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    name="action"
                    value="valider-confirme"
                    className="min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white"
                  >
                    Je valide
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </form>
  );
}
