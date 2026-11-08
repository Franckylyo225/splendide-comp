import Link from 'next/link';
import { BoutonImprimer } from './BoutonImprimer';

export type SectionLegale = {
  id: string;
  titre: string;
  contenu: React.ReactNode;
};

type Props = {
  titre: string;
  chapo?: string;
  version?: string | null;
  miseAJour?: string | null;
  sections: SectionLegale[];
  avertissement?: string;
};

/** Gabarit commun aux quatre pages légales : sommaire ancré, version datée,
 *  impression. Le règlement des votes doit être publié avant l'ouverture des
 *  votes et porter une version figée (brief §6.8). */
export function PageLegale({ titre, chapo, version, miseAJour, sections, avertissement }: Props) {
  return (
    <div className="conteneur py-s-12 md:py-s-16">
      <nav aria-label="Fil d’Ariane" className="text-petit text-gris-600">
        <Link href="/" className="underline">
          Accueil
        </Link>
        <span aria-hidden="true"> / </span>
        {titre}
      </nav>

      <div className="mt-s-5 flex flex-wrap items-start justify-between gap-s-4">
        <h1 className="font-display text-display-l">{titre}</h1>
        <BoutonImprimer />
      </div>

      {(version || miseAJour) && (
        <p className="mt-s-3 text-petit text-gris-600">
          {version && <span className="font-bold">{version}</span>}
          {version && miseAJour && ' · '}
          {miseAJour && `mis à jour le ${miseAJour}`}
        </p>
      )}

      {chapo && <p className="mesure mt-s-5 text-corps-l text-encre2">{chapo}</p>}

      {avertissement && (
        <p className="mesure mt-s-6 rounded-champ bg-avert-50 p-s-4 text-avert-900">
          {avertissement}
        </p>
      )}

      <nav aria-label="Sommaire" className="mt-s-10 rounded-bloc bg-gris-50 p-s-6 print:hidden">
        <p className="surtitre text-gris-600">Sommaire</p>
        <ol className="mt-s-3 space-y-s-2">
          {sections.map((s, i) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="inline-flex min-h-cible items-center underline">
                {i + 1}. {s.titre}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mesure mt-s-10 space-y-s-10">
        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className="scroll-mt-s-20">
            <h2 className="font-display text-display-s">
              {i + 1}. {s.titre}
            </h2>
            <div className="mt-s-4 space-y-s-3 text-encre2">{s.contenu}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
