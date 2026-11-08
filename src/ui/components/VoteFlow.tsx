'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Heart, X } from 'lucide-react';
import { MESSAGES } from '@/modules/vote/messages';
import { OtpInput } from '@/ui/primitives/OtpInput';

type Etape = 'numero' | 'code' | 'merci';

type Props = {
  slug: string;
  prenom: string;
  categorie: string;
  lienPartage: string;
  /** Vrai si le numéro est déjà vérifié : on saute les deux premières étapes. */
  sessionVerifiee: boolean;
  /** Faux pendant la recette : la saisie du numéro vaut vote. */
  exigeCode: boolean;
  onFermer: () => void;
  onVoteEnregistre: () => void;
};

const DUREE_RENVOI = 60;

export function VoteFlow({
  slug,
  prenom,
  categorie,
  lienPartage,
  sessionVerifiee,
  exigeCode,
  onFermer,
  onVoteEnregistre,
}: Props) {
  const [etape, setEtape] = useState<Etape>('numero');
  const [numero, setNumero] = useState('');
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [numeroMasque, setNumeroMasque] = useState('');
  const [canal, setCanal] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [renvoiDans, setRenvoiDans] = useState(0);
  const [autreCategorie, setAutreCategorie] = useState<{ nom: string; code: string } | null>(null);
  const dialogue = useRef<HTMLDivElement>(null);

  // Vote en un appui quand le numéro est déjà vérifié.
  useEffect(() => {
    if (!sessionVerifiee) return;
    void confirmer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionVerifiee]);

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
    if (renvoiDans <= 0) return;
    const id = setTimeout(() => setRenvoiDans((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [renvoiDans]);

  async function appeler(chemin: string, corps: unknown) {
    try {
      const reponse = await fetch(chemin, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(corps),
      });
      return (await reponse.json()) as Record<string, unknown>;
    } catch {
      // Réseau coupé : le vote n'est pas enregistré, et on le dit.
      return { ok: false, message: MESSAGES.horsLigne, horsLigne: true };
    }
  }

  async function demander(forcerSms = false) {
    setOccupe(true);
    setErreur(null);
    const r = await appeler('/api/vote/otp', { slug, numero, sms: forcerSms });
    setOccupe(false);
    if (!r.ok) return setErreur(String(r.message));

    // Édition sans code : le vote est déjà enregistré côté serveur.
    if (r.voteDirect) {
      setAutreCategorie((r.autreCategorie as { nom: string; code: string } | null) ?? null);
      setEtape('merci');
      onVoteEnregistre();
      return;
    }

    setNumeroMasque(String(r.numeroMasque ?? ''));
    setCanal((r.canal as 'whatsapp' | 'sms') ?? 'whatsapp');
    setRenvoiDans(DUREE_RENVOI);
    setCode('');
    setEtape('code');
  }

  async function confirmer(codeSaisi?: string) {
    setOccupe(true);
    setErreur(null);
    const r = await appeler('/api/vote/confirm', {
      slug,
      ...(sessionVerifiee && !codeSaisi ? {} : { code: codeSaisi ?? code }),
    });
    setOccupe(false);
    if (!r.ok) {
      setErreur(String(r.message));
      if (!sessionVerifiee) setCode('');
      return;
    }
    setAutreCategorie((r.autreCategorie as { nom: string; code: string } | null) ?? null);
    setEtape('merci');
    onVoteEnregistre();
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
            {etape !== 'merci' && (
              <p className="surtitre text-rose-600">
                Vote pour {prenom} · {categorie}
              </p>
            )}
            <h2 id="titre-vote" className="font-display text-display-s">
              {etape === 'numero' && MESSAGES.titreNumero}
              {etape === 'code' && MESSAGES.titreCode}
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
          <p role="alert" className="mb-s-4 rounded-champ bg-alerte-50 p-s-3 text-alerte-900">
            {erreur}
          </p>
        )}

        {etape === 'numero' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void demander();
            }}
          >
            <label htmlFor="numero" className="block font-bold">
              {MESSAGES.libelleNumero}
            </label>
            <div className="mt-s-2 flex items-center gap-s-2 rounded-champ border-2 border-gris-200 focus-within:border-rose-600">
              <span className="pl-s-4 font-bold text-gris-600">+225</span>
              <input
                id="numero"
                name="numero"
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="07 07 12 34 56"
                className="min-h-[56px] w-full rounded-champ bg-transparent pr-s-4 text-corps-l outline-none"
              />
            </div>
            <p className="mt-s-3 text-petit text-gris-600">
              {exigeCode ? MESSAGES.aideGratuite : MESSAGES.aideSansCode}
            </p>

            <button
              type="submit"
              disabled={occupe || numero.replace(/\D/g, '').length < 8}
              className="mt-s-5 flex min-h-vote w-full items-center justify-center rounded-pilule bg-rose-500 font-bold uppercase tracking-wide text-white disabled:bg-gris-200 disabled:text-gris-600"
            >
              {occupe
                ? MESSAGES.voteEnCours
                : exigeCode
                  ? MESSAGES.actionRecevoirCode
                  : MESSAGES.voterPour(prenom)}
            </button>

            <details className="mt-s-4 text-petit">
              <summary className="cursor-pointer font-bold text-rose-600">
                {MESSAGES.pourquoiNumero}
              </summary>
              <p className="mt-s-2 text-gris-600">{MESSAGES.reponsePourquoiNumero}</p>
            </details>
          </form>
        )}

        {etape === 'code' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void confirmer();
            }}
          >
            <p className="mb-s-4 text-petit text-gris-600">
              {MESSAGES.envoyeSur(canal === 'sms' ? 'SMS' : 'WhatsApp', numeroMasque)}
            </p>

            <OtpInput
              valeur={code}
              onChange={setCode}
              onComplet={(c) => void confirmer(c)}
              erreur={Boolean(erreur)}
            />

            <button
              type="submit"
              disabled={occupe || code.length < 6}
              className="mt-s-5 flex min-h-vote w-full items-center justify-center rounded-pilule bg-rose-500 font-bold uppercase tracking-wide text-white disabled:bg-gris-200 disabled:text-gris-600"
            >
              {occupe ? MESSAGES.voteEnCours : MESSAGES.actionValider}
            </button>

            <p className="mt-s-4 text-center text-petit text-gris-600">
              {renvoiDans > 0 ? MESSAGES.nouveauCodeDans(renvoiDans) : ''}
            </p>

            <div className="mt-s-3 flex flex-wrap justify-center gap-s-4 text-petit">
              <button
                type="button"
                disabled={renvoiDans > 0 || occupe}
                onClick={() => void demander(true)}
                className="min-h-cible font-bold text-rose-600 disabled:text-gris-500"
              >
                {MESSAGES.recevoirParSms}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEtape('numero');
                  setErreur(null);
                }}
                className="min-h-cible font-bold text-rose-600"
              >
                <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" className="mr-1 inline" />
                {MESSAGES.changerDeNumero}
              </button>
            </div>
          </form>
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
