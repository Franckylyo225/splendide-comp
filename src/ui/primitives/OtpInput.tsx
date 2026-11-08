'use client';

import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';

type Props = {
  valeur: string;
  onChange: (valeur: string) => void;
  onComplet?: (valeur: string) => void;
  erreur?: boolean;
  nomChamp?: string;
};

/** Six cases pour le code reçu.
 *  Le premier champ porte `autocomplete="one-time-code"` : sur Android comme
 *  sur iOS, le clavier propose alors le code reçu par SMS en un appui. Le
 *  collage d'un code entier est réparti sur les six cases. */
export function OtpInput({ valeur, onChange, onComplet, erreur, nomChamp = 'code' }: Props) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const [secousse, setSecousse] = useState(false);

  useEffect(() => {
    if (!erreur) return;
    setSecousse(true);
    const id = setTimeout(() => setSecousse(false), 220);
    return () => clearTimeout(id);
  }, [erreur]);

  const poser = (index: number, chiffres: string) => {
    const tableau = valeur.padEnd(6, ' ').split('');
    for (let i = 0; i < chiffres.length && index + i < 6; i++) {
      tableau[index + i] = chiffres[i];
    }
    const suivant = tableau.join('').replace(/\s/g, '');
    onChange(suivant);
    const prochain = Math.min(5, index + chiffres.length);
    refs.current[prochain]?.focus();
    if (suivant.length === 6) onComplet?.(suivant);
  };

  return (
    <div
      className={clsx('flex justify-between gap-s-2', secousse && 'animate-[secousse_200ms_ease-in-out]')}
      role="group"
      aria-label="Code à six chiffres"
    >
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          name={`${nomChamp}-${i}`}
          value={valeur[i] ?? ''}
          onChange={(e) => poser(i, e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !valeur[i] && i > 0) refs.current[i - 1]?.focus();
          }}
          onPaste={(e) => {
            e.preventDefault();
            poser(0, e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6));
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          aria-label={`Chiffre ${i + 1}`}
          className={clsx(
            'h-16 w-full min-w-0 rounded-champ border-2 text-center font-display text-display-s',
            'focus:border-rose-600 focus:outline-none',
            erreur ? 'border-alerte bg-alerte-50' : 'border-gris-200 bg-white',
          )}
        />
      ))}
    </div>
  );
}
