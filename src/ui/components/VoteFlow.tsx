'use client';

import { useEffect, useRef, useState } from 'react';
import { Heart, X } from 'lucide-react';
import { MESSAGES } from '@/modules/vote/messages';

type Etape = 'vote' | 'merci';

type Props = {
  slug: string;
  prenom: string;
  categorie: string;
  lienPartage: string;
  onFermer: () => void;
  onVoteEnregistre: () => void;
};

export function VoteFlow({
  slug,
  prenom,
  categorie,
  lienPartage,
  onFermer,
  onVoteEnregistre,
}: Props) {
  const [etape, setEtape] = useState<Etape>('vote');
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [autreCategorie, setAutreCategorie] = useState<{ nom: string; code: string } | null>(null);
  const dialogue = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogue.current?.focus();
    const fermerAuClavier = (e: KeyboardEvent) => e.key === 'Escape' && onFermer();
    document.addEventListener('keydown', fermerAuClavier);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', fermerAuClavier);
      document.body.style.overflow = '';
    };
  }, [onFermer]);

  useEffect(() => {
    void voter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function voter() {
    setOccupe(true);
    setErreur(null);
    try {
      const reponse = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slug }),
      });
      const r = (await reponse.json()) as Record<string, unknown>;
      if (!r.ok) {
        setErreur(String(r.message));
        setOccupe(false);
        return;
      }
      setAutreCategorie((r.autreCategorie as { nom: string; code: string } | null) ?? null);
      setEtape('merci');
      onVoteEnregistre();
    } catch {
      setErreur(MESSAGES.horsLigne);
    } finally {
      setOccupe(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--voile-modale)] md:items-center">
      <div
        ref={dialogue}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-vote"
        tabIndex={-1}
        className="w-full max-w-[480px] rounded-t-bloc bg-white p-s-6 shadow-modale outline-none md:rounded-bloc"
      >
        <div className="mb-s-4 flex items-start justify-between gap-s-4">
          <div>
            {etape === 'vote' && (
              <p className="surtitre text-rose-600">
                Vote pour {prenom} · {categorie}
              </p>
            )}
            <h2 id="titre-vote" className="font-display text-display-s">
              {etape === 'vote' && (occupe ? MESSAGES.voteEnCours : 'Voter')}
              {etape === 'merci' && MESSAGES.merci}
            </h2>
          </div>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pilule hover:bg-gris-50"
          >
            <X size={24} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {erreur && (
          <div>
            <p role="alert" className="mb-s-4 rounded-champ bg-alerte-50 p-s-3 text-alerte-900">
              {erreur}
            </p>
            <button
              type="button"
              onClick={() => void voter()}
              disabled={occupe}
              className="flex min-h-vote w-full items-center justify-center gap-s-3 rounded-pilule bg-rose-500 font-bold uppercase tracking-wide text-white disabled:bg-gris-200 disabled:text-gris-600"
            >
              {MESSAGES.reessayer}
            </button>
          </div>
        )}

        {etape === 'vote' && !erreur && (
          <p className="text-center text-gris-600">{MESSAGES.voteEnCours}</p>
        )}

        {etape === 'merci' && (
          <div>
            <p className="text-corps-l">
              {MESSAGES.voteEnregistrePour(prenom)}
            </p>
            <p className="mt-s-2 text-petit text-gris-600">{MESSAGES.reviensDemain}</p>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(MESSAGES.messagePartage(prenom, lienPartage))}`}
              className="mt-s-5 flex min-h-vote w-full items-center justify-center gap-s-2 rounded-pilule bg-wa font-bold text-noir"
              rel="noreferrer"
            >
              <Heart size={20} strokeWidth={2} aria-hidden="true" />
              {MESSAGES.partagerWhatsApp}
            </a>

            {autreCategorie && (
              <p className="mt-s-5 rounded-champ bg-rose-50 p-s-4 text-petit">
                <span className="block font-bold text-rose-700">
                  {MESSAGES.autreCategorieDisponible(autreCategorie.nom)}
                </span>
                <a href="/finalistes" className="mt-s-2 inline-block font-bold underline">
                  {MESSAGES.voirFinalistesCategorie(autreCategorie.nom)}
                </a>
              </p>
            )}

            <button
              type="button"
              onClick={onFermer}
              className="mt-s-4 min-h-cible w-full font-bold text-gris-600"
            >
              Fermer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
