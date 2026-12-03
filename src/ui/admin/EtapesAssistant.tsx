/** Les trois étapes de l'assistant de création.
 *
 *  Un fil d'avancement, pas une navigation : on ne saute pas à l'étape 3 d'une
 *  compétition qui n'existe pas encore. L'étape courante porte
 *  `aria-current="step"`, les précédentes sont marquées faites. */
const ETAPES = [
  { n: 1, libelle: 'Infos' },
  { n: 2, libelle: 'Finalistes' },
  { n: 3, libelle: 'Vérifier' },
] as const;

export function EtapesAssistant({ active }: { active: 1 | 2 | 3 }) {
  return (
    <nav aria-label="Étapes de la création" className="mt-s-5">
      <ol className="flex flex-wrap items-center gap-s-3">
        {ETAPES.map((e) => {
          const faite = e.n < active;
          const courante = e.n === active;
          return (
            <li key={e.n} className="flex items-center gap-s-3">
              <span
                aria-current={courante ? 'step' : undefined}
                className={
                  courante
                    ? 'flex min-h-cible items-center gap-s-2 rounded-pilule bg-rose-500 px-s-4 font-bold text-white'
                    : faite
                      ? 'flex min-h-cible items-center gap-s-2 rounded-pilule bg-nuit-900 px-s-4 font-bold text-white'
                      : 'flex min-h-cible items-center gap-s-2 rounded-pilule border-2 border-gris-300 px-s-4 font-bold text-gris-600'
                }
              >
                <span aria-hidden="true">{e.n}</span>
                {e.libelle}
                {faite && <span className="sr-only">(fait)</span>}
              </span>
              {e.n < 3 && <span aria-hidden="true" className="text-gris-400">→</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
