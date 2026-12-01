import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import { ArrowRight, Check, X } from 'lucide-react';
import { formatFcfa } from '@/lib/format/money';
import type { EtatEtape, Etape } from '@/modules/edition/etapes';

/** Blocs d'édition de l'accueil et des pages institutionnelles.
 *  Tous sont des composants serveur : aucun n'ajoute de JavaScript au lot. */

/* --- Bandeau rose défilant ------------------------------------------- */

export function BandeauRose({ mentions }: { mentions: string[] }) {
  return (
    <div className="bg-rose-500 py-s-4">
      <div className="conteneur flex flex-wrap items-center justify-center gap-x-s-8 gap-y-s-2 text-center">
        {mentions.map((m, i) => (
          <span key={m} className="flex items-center gap-x-s-8">
            {i > 0 && (
              <span aria-hidden="true" className="text-white/60">
                •
              </span>
            )}
            <span className="surtitre text-white">{m}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* --- Chiffre clé ------------------------------------------------------ */

export function StatCard({
  valeur,
  libelle,
  sombre = false,
}: {
  valeur: string;
  libelle: string;
  sombre?: boolean;
}) {
  return (
    <div className={clsx('border-t-2 pt-s-4', sombre ? 'border-rose-500' : 'border-rose-500')}>
      <p className={clsx('font-display text-display-m', sombre ? 'text-white' : 'text-noir')}>
        {valeur}
      </p>
      <p className={clsx('mt-s-2 text-petit', sombre ? 'text-gris-300' : 'text-gris-600')}>
        {libelle}
      </p>
    </div>
  );
}

/* --- Pondération ------------------------------------------------------ */

/** Deux parts, et deux seulement : la note du jury et le vote du public. Les
 *  ventes ne pèsent plus dans le classement — elles restent au palmarès des
 *  éditions déjà proclamées, où elles ont été figées. */
export function WeightBar({ jury, publicPct }: { jury: number; publicPct: number }) {
  const segments = [
    { valeur: jury, libelle: 'Jury', classe: 'bg-nuit-900 text-white' },
    { valeur: publicPct, libelle: 'Public', classe: 'bg-rose-500 text-white' },
  ];

  return (
    <div
      className="flex overflow-hidden rounded-champ"
      role="img"
      aria-label={`Classement : ${jury} % note du jury, ${publicPct} % vote du public`}
    >
      {segments.map((s) => (
        // À 360 px, le segment des ventes ne fait que 72 px : la typographie
        // se resserre plutôt que de déborder.
        <div
          key={s.libelle}
          className={clsx('p-s-2 md:p-s-4', s.classe)}
          style={{ width: `${s.valeur}%` }}
        >
          <span className="block font-display text-titre-m">{s.valeur} %</span>
          <span className="block text-micro md:text-petit">{s.libelle}</span>
        </div>
      ))}
    </div>
  );
}

/* --- Prix ------------------------------------------------------------- */

export function PrizeCard({
  nom,
  montantFcfa,
  description,
  variante = 'contour',
}: {
  nom: string;
  montantFcfa: number | null;
  description?: string | null;
  variante?: 'contour' | 'rose' | 'sombre';
}) {
  const styles = {
    contour: 'border-2 border-gris-200 bg-white text-noir',
    rose: 'bg-rose-500 text-white',
    sombre: 'bg-nuit-900 text-white',
  } as const;

  return (
    <div className={clsx('flex items-center justify-between gap-s-4 rounded-bloc p-s-5', styles[variante])}>
      <div>
        <p className={clsx('surtitre', variante === 'contour' ? 'text-gris-600' : 'text-white/80')}>
          {nom}
        </p>
        {description && <p className="mt-s-1 font-bold">{description}</p>}
      </div>
      {/* Un prix sans montant confirmé n'affiche rien plutôt qu'un chiffre inventé. */}
      {montantFcfa !== null && (
        <p className="shrink-0 font-display text-display-s">{formatFcfa(montantFcfa)}</p>
      )}
    </div>
  );
}

/* --- Frise des étapes ------------------------------------------------- */

const POINT: Record<EtatEtape, string> = {
  terminee: 'bg-noir text-white',
  en_cours: 'bg-rose-500 text-white ring-[6px] ring-rose-50',
  a_venir: 'border-2 border-gris-400 bg-white text-gris-600',
};

const LIBELLE: Record<EtatEtape, string> = {
  terminee: 'Terminée',
  en_cours: 'En cours',
  a_venir: 'À venir',
};

export function StepTimeline({ etapes }: { etapes: (Etape & { etat: EtatEtape })[] }) {
  return (
    <ol aria-label="Étapes de la compétition" className="grid gap-s-6 md:grid-cols-6 md:gap-s-4">
      {etapes.map((e, i) => (
        <li key={e.code} className="flex gap-s-4 md:block">
          <div className="flex flex-col items-center md:w-full md:flex-row">
            <span
              className={clsx(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-pilule font-bold',
                POINT[e.etat],
              )}
            >
              {i + 1}
            </span>
            <span
              aria-hidden="true"
              className={clsx(
                'md:h-[2px] md:w-full',
                'w-[2px] flex-1 md:flex-none',
                e.etat === 'terminee' ? 'bg-noir' : 'bg-gris-200',
                i === etapes.length - 1 && 'md:hidden',
              )}
            />
          </div>

          <div className="pb-s-6 md:pb-0 md:pt-s-4">
            <p
              className={clsx(
                'surtitre',
                e.etat === 'en_cours' ? 'text-rose-600' : 'text-gris-600',
              )}
            >
              {LIBELLE[e.etat]}
            </p>
            <p className="mt-s-1 font-bold">{e.nom}</p>
            {e.description && <p className="mt-s-1 text-petit text-gris-600">{e.description}</p>}
            {e.dureeAffichee && (
              <p className="mt-s-1 text-petit text-gris-500">{e.dureeAffichee}</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

/* --- Citation --------------------------------------------------------- */

export function QuoteBlock({
  avant,
  accent,
  source,
}: {
  avant: string;
  accent?: string;
  source?: string;
}) {
  return (
    <figure>
      <blockquote className="font-display text-display-s">
        {/* Le guillemet fermant reste sur la dernière ligne du texte : placé
            après un bloc, il tomberait seul à la ligne. */}
        «&nbsp;{avant}
        {accent ? (
          <span className="block text-rose-600">{accent}&nbsp;»</span>
        ) : (
          <>&nbsp;»</>
        )}
      </blockquote>
      {source && <figcaption className="mt-s-4 text-petit text-gris-600">{source}</figcaption>}
    </figure>
  );
}

/* --- On juge / on ne juge pas ----------------------------------------- */

export function CeQuOnJuge({
  juge,
  pasJuge,
}: {
  juge: string[];
  pasJuge: string[];
}) {
  return (
    <div className="grid gap-s-4 sm:grid-cols-2">
      <div className="rounded-bloc bg-succes-50 p-s-5">
        <p className="surtitre text-succes-900">On juge</p>
        <ul className="mt-s-3 space-y-s-2">
          {juge.map((j) => (
            <li key={j} className="flex items-center gap-s-2">
              <Check size={18} strokeWidth={2.5} className="shrink-0 text-succes" aria-hidden="true" />
              {j}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-bloc bg-gris-50 p-s-5">
        <p className="surtitre text-gris-600">On ne juge pas</p>
        <ul className="mt-s-3 space-y-s-2">
          {pasJuge.map((j) => (
            <li key={j} className="flex items-center gap-s-2 text-gris-600">
              <X size={18} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
              {j}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* --- FAQ -------------------------------------------------------------- */

export function FaqListe({ questions }: { questions: { q: string; r: string }[] }) {
  if (questions.length === 0) return null;
  return (
    <div className="divide-y divide-gris-200 border-y border-gris-200">
      {questions.map((item) => (
        <details key={item.q} className="group py-s-4">
          <summary className="flex min-h-cible cursor-pointer list-none items-center justify-between gap-s-4 font-bold">
            {item.q}
            <span
              aria-hidden="true"
              className="shrink-0 text-display-s font-normal leading-none text-rose-600 transition-transform duration-normale group-open:rotate-45"
            >
              +
            </span>
          </summary>
          <p className="mesure mt-s-3 text-gris-600">{item.r}</p>
        </details>
      ))}
    </div>
  );
}

/* --- Partenaires ------------------------------------------------------ */

export function PartnerGrid({
  partenaires,
}: {
  partenaires: { id: string; nom: string; logoUrl: string | null; roleAffiche?: string | null }[];
}) {
  if (partenaires.length === 0) return null;
  return (
    <ul className="grid grid-cols-2 gap-s-3 sm:grid-cols-3 md:grid-cols-4">
      {partenaires.map((p) => (
        <li
          key={p.id}
          className="flex min-h-[112px] flex-col items-center justify-center gap-s-2 rounded-champ border border-gris-200 bg-white px-s-4 py-s-4 text-center text-petit"
        >
          {p.logoUrl ? (
            // Le nom reste porté par le texte alternatif : un logo seul n'est
            // pas lisible par tout le monde.
            <Image
              src={p.logoUrl}
              alt={p.nom}
              width={240}
              height={120}
              sizes="240px"
              // Borné en hauteur ET en largeur : sans la seconde limite, un
              // logo carré paraît deux fois plus petit qu'un logo large.
              className="max-h-16 w-auto max-w-[78%] object-contain"
            />
          ) : (
            <span className="font-bold">{p.nom}</span>
          )}
          {p.roleAffiche && <span className="text-gris-600">{p.roleAffiche}</span>}
        </li>
      ))}
    </ul>
  );
}

/* --- Double appel à l'action ------------------------------------------ */

/** Les deux portes d'entrée du site. Hors période d'inscription, la première
 *  ne promet pas une inscription qui n'est pas ouverte. */
export function CtaDouble({ inscriptionsOuvertes = true }: { inscriptionsOuvertes?: boolean }) {
  return (
    <div className="grid gap-s-4 md:grid-cols-2">
      <Link
        href="/candidater"
        className="group flex items-center justify-between gap-s-4 rounded-bloc bg-rose-600 p-s-8 text-white"
      >
        <span>
          <span className="block font-display text-display-s">Tu sais vendre ?</span>
          <span className="mt-s-2 block">
            {inscriptionsOuvertes
              ? 'Inscris-toi, c’est gratuit.'
              : 'Les inscriptions ne sont pas encore ouvertes. Vois les conditions.'}
          </span>
        </span>
        <ArrowRight
          size={28}
          strokeWidth={2}
          aria-hidden="true"
          className="shrink-0 transition-transform duration-normale group-hover:translate-x-1"
        />
      </Link>

      <Link
        href="/devenir-partenaire"
        className="group flex items-center justify-between gap-s-4 rounded-bloc bg-nuit-900 p-s-8 text-white"
      >
        <span>
          <span className="block font-display text-display-s">Entreprise ou institution</span>
          <span className="mt-s-2 block text-gris-300">Devenez partenaire de l’édition.</span>
        </span>
        <ArrowRight
          size={28}
          strokeWidth={2}
          aria-hidden="true"
          className="shrink-0 transition-transform duration-normale group-hover:translate-x-1"
        />
      </Link>
    </div>
  );
}
