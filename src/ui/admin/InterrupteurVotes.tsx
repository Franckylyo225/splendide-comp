'use client';

import { useState } from 'react';
import clsx from 'clsx';

type Props = {
  editionId: string;
  phase: string;
  /** Vrai quand l'utilisateur a le droit de changer la phase. */
  autorise: boolean;
  /** Écran où revenir après l'action. Par défaut le tableau de bord. */
  retour?: string;
};

const CHOIX: { cle: string; libelle: string }[] = [
  { cle: 'competition_en_cours', libelle: 'Compétition' },
  { cle: 'votes_ouverts', libelle: 'Votes ouverts' },
  { cle: 'votes_clos', libelle: 'Votes clos' },
  { cle: 'resultats', libelle: 'Résultats' },
  { cle: 'archivee', libelle: 'Archivée' },
];

/** Interrupteur des votes et sélecteur de phase.
 *  Fermer les votes demande la saisie du mot CLOTURER : sans JavaScript, le
 *  champ est simplement toujours visible. */
export function InterrupteurVotes({ editionId, phase, autorise, retour }: Props) {
  const [cible, setCible] = useState<string | null>(null);
  const votesOuverts = phase === 'votes_ouverts';

  return (
    <div className="rounded-bloc border-2 border-gris-200 bg-white p-s-6">
      <div className="flex flex-wrap items-center justify-between gap-s-4">
        <div>
          <p className="surtitre text-gris-600">Phase affichée sur le site</p>
          <p className="mt-s-2 font-display text-titre-m">
            {CHOIX.find((c) => c.cle === phase)?.libelle ?? phase}
          </p>
        </div>
        {votesOuverts && (
          <span className="inline-flex items-center gap-s-2 rounded-pilule bg-succes-50 px-s-4 py-s-2 font-bold text-succes-900">
            <span aria-hidden="true" className="h-2 w-2 rounded-pilule bg-succes" />
            Les votes sont ouverts
          </span>
        )}
      </div>

      {!autorise ? (
        <p className="mt-s-5 text-petit text-gris-600">
          Seul le super-admin peut changer la phase.
        </p>
      ) : (
        <form method="post" action="/admin/actions/phase" className="mt-s-5">
          <input type="hidden" name="editionId" value={editionId} />
          {retour && <input type="hidden" name="retour" value={retour} />}

          <fieldset>
            <legend className="sr-only">Choisir la phase</legend>
            <div className="flex flex-wrap gap-s-2">
              {CHOIX.map((c) => (
                <label
                  key={c.cle}
                  className={clsx(
                    'flex min-h-cible cursor-pointer items-center rounded-pilule border-2 px-s-5 font-bold',
                    'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2',
                    (cible ?? phase) === c.cle
                      ? 'border-noir bg-noir text-white'
                      : 'border-gris-200 hover:border-noir',
                  )}
                >
                  <input
                    type="radio"
                    name="phase"
                    value={c.cle}
                    defaultChecked={phase === c.cle}
                    onChange={() => setCible(c.cle)}
                    className="sr-only"
                  />
                  {c.libelle}
                </label>
              ))}
            </div>
          </fieldset>

          {/* Le mot de confirmation n'est exigé que pour fermer des votes ouverts. */}
          {votesOuverts && (cible === null || cible !== 'votes_ouverts') && (
            <div className="mt-s-5 rounded-champ bg-alerte-50 p-s-4">
              <label htmlFor="confirmation" className="block font-bold text-alerte-900">
                Fermer les votes gèle la compétition. Saisissez CLOTURER pour confirmer.
              </label>
              <input
                id="confirmation"
                name="confirmation"
                autoComplete="off"
                placeholder="CLOTURER"
                className="mt-s-3 min-h-[48px] w-full max-w-[280px] rounded-champ border-2 border-alerte bg-white px-s-4 font-bold uppercase tracking-wide outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            className="mt-s-5 min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white"
          >
            Appliquer la phase
          </button>
        </form>
      )}
    </div>
  );
}
