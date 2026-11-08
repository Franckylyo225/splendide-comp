'use client';

import { useEffect, useState } from 'react';
import clsx from 'clsx';

type Props = {
  /** Date de clôture, en ISO. */
  echeance: string;
  variante?: 'large' | 'compact';
  /** Rendu côté serveur : évite un trou pendant l'hydratation. */
  initial?: string;
};

function reste(echeance: number, maintenant: number) {
  const ms = Math.max(0, echeance - maintenant);
  return {
    expire: ms === 0,
    jours: Math.floor(ms / 86_400_000),
    heures: Math.floor((ms % 86_400_000) / 3_600_000),
    minutes: Math.floor((ms % 3_600_000) / 60_000),
    secondes: Math.floor((ms % 60_000) / 1000),
    derniereHeure: ms > 0 && ms < 3_600_000,
  };
}

/** Compte à rebours de clôture des votes.
 *  À l'échéance, il bascule seul sur « Votes clos » : aucune intervention
 *  humaine n'est nécessaire, et le serveur refuse les votes de toute façon.
 *
 *  Rien n'est calculé au rendu serveur : la page est servie depuis le cache,
 *  une durée calculée là-bas serait fausse de plusieurs dizaines de secondes,
 *  et elle ne correspondrait pas à ce que le client affiche dans la seconde
 *  qui suit. Le compte s'affiche donc après hydratation. */
export function Countdown({ echeance, variante = 'large' }: Props) {
  const cible = new Date(echeance).getTime();
  const [t, setT] = useState<ReturnType<typeof reste> | null>(null);

  useEffect(() => {
    setT(reste(cible, Date.now()));
    const id = setInterval(() => setT(reste(cible, Date.now())), 1000);
    return () => clearInterval(id);
  }, [cible]);

  if (t === null) {
    // Gabarit vide, aux dimensions définitives : la mise en page ne bouge pas
    // quand les chiffres arrivent.
    return variante === 'compact' ? (
      <p className="font-display text-titre-m text-transparent" aria-hidden="true">
        00j 00h 00m
      </p>
    ) : (
      <div className="flex gap-s-3" aria-hidden="true">
        {['jours', 'heures', 'min', 'sec'].map((unite) => (
          <div key={unite} className="min-w-[72px] rounded-champ bg-nuit-800 px-s-3 py-s-3 text-center">
            <span className="block font-display text-display-s text-nuit-600">--</span>
            <span className="block text-micro uppercase tracking-wide text-nuit-600">{unite}</span>
          </div>
        ))}
      </div>
    );
  }

  if (t.expire) {
    return (
      <p className="font-display text-display-s" role="status">
        Votes clos
      </p>
    );
  }

  const libelle = `Clôture dans ${t.jours} jours, ${t.heures} heures et ${t.minutes} minutes`;

  if (variante === 'compact') {
    return (
      <p
        role="timer"
        aria-label={libelle}
        className={clsx('font-display text-titre-m', t.derniereHeure && 'animate-pulse text-rose-600')}
      >
        {String(t.jours).padStart(2, '0')}j {String(t.heures).padStart(2, '0')}h{' '}
        {String(t.minutes).padStart(2, '0')}m
      </p>
    );
  }

  const cases: [number, string][] = [
    [t.jours, 'jours'],
    [t.heures, 'heures'],
    [t.minutes, 'min'],
    [t.secondes, 'sec'],
  ];

  return (
    <div role="timer" aria-label={libelle} className="flex gap-s-3">
      {cases.map(([valeur, unite]) => (
        <div
          key={unite}
          className={clsx(
            'min-w-[72px] rounded-champ bg-nuit-800 px-s-3 py-s-3 text-center',
            t.derniereHeure && unite === 'sec' && 'animate-pulse',
          )}
        >
          <span className="block font-display text-display-s text-white">
            {String(valeur).padStart(2, '0')}
          </span>
          <span className="block text-micro uppercase tracking-wide text-rose-300">{unite}</span>
        </div>
      ))}
    </div>
  );
}
