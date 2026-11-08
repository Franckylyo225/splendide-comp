import type { Metadata } from 'next';
import { contraste, niveau } from '@/lib/a11y/contraste';
import { dateHeure, dateLongue } from '@/lib/format/date';
import { formatFcfa, formatFcfaCompact } from '@/lib/format/money';

export const metadata: Metadata = {
  title: 'Socle du design system',
  robots: { index: false, follow: false },
};

const COULEURS: { jeton: string; hex: string; usage: string; sur: string }[] = [
  { jeton: 'rose-500', hex: '#E6007E', usage: 'Boutons pleins, aplats', sur: '#FFFFFF' },
  { jeton: 'rose-600', hex: '#C20068', usage: 'Texte rose, liens, survol', sur: '#FFFFFF' },
  { jeton: 'rose-700', hex: '#9E0055', usage: 'Texte sur rose-50', sur: '#FDE7F2' },
  { jeton: 'rose-300', hex: '#FF4DA6', usage: 'Rose sur fond sombre', sur: '#0B1A22' },
  { jeton: 'rose-50', hex: '#FDE7F2', usage: 'Fonds teintés, badges', sur: '#FFFFFF' },
  { jeton: 'nuit-900', hex: '#0B1A22', usage: 'Fonds sombres, pied de page', sur: '#FFFFFF' },
  { jeton: 'nuit-800', hex: '#152A35', usage: 'Cartes sur fond sombre', sur: '#FFFFFF' },
  { jeton: 'noir', hex: '#111111', usage: 'Texte principal', sur: '#FFFFFF' },
  { jeton: 'encre-2', hex: '#3A474E', usage: 'Paragraphes', sur: '#FFFFFF' },
  { jeton: 'gris-600', hex: '#5B6B73', usage: 'Texte secondaire, légendes', sur: '#FFFFFF' },
  { jeton: 'gris-200', hex: '#E6EAEC', usage: 'Bordures, champs', sur: '#FFFFFF' },
  { jeton: 'vert-wa', hex: '#25D366', usage: 'Boutons WhatsApp', sur: '#111111' },
  { jeton: 'succes', hex: '#0E7C4A', usage: 'Confirmations', sur: '#FFFFFF' },
  { jeton: 'alerte', hex: '#B3261E', usage: 'Erreurs', sur: '#FFFFFF' },
];

const ECHELLE = [
  { jeton: 'display-xl', classe: 'text-display-xl', exemple: '1 000 000 FCFA' },
  { jeton: 'display-l', classe: 'text-display-l', exemple: 'Les 20 finalistes' },
  { jeton: 'display-m', classe: 'text-display-m', exemple: 'Comment on gagne' },
  { jeton: 'display-s', classe: 'text-display-s', exemple: 'Pas un concours de beauté' },
];

export default function SoclePage() {
  const maintenant = new Date('2027-01-20T00:00:00Z');

  return (
    <main className="conteneur py-s-12">
      <p className="surtitre text-rose-600">Lot 0 · vérification du socle</p>
      <h1 data-testid="titre-display" className="font-display text-display-l mt-s-2">
        Design system
        <br />
        <span className="text-rose-600">Splendide Compétition</span>
      </h1>
      <p className="mesure mt-s-4 text-corps-l text-encre2">
        Cette page n’est pas publique. Elle prouve que les tokens, les polices et les utilitaires du
        dossier de design sont bien branchés, et sert de référence pendant tout le développement.
      </p>

      {/* Couleurs et contrastes */}
      <h2 className="font-display text-display-s mt-s-16">Couleurs et contrastes</h2>
      <p className="mesure mt-s-2 text-petit text-gris-600">
        Ratios calculés par <code>src/lib/a11y/contraste.ts</code>. Les règles du design system sont
        gardées par des tests : un token modifié qui casse une règle fait échouer la suite.
      </p>
      <ul className="mt-s-6 grid grid-cols-1 gap-s-3 xs:grid-cols-2 md:grid-cols-3">
        {COULEURS.map((c) => {
          const ratio = contraste(c.hex, c.sur);
          return (
            <li
              key={c.jeton}
              className="flex items-center gap-s-4 rounded-champ border-2 border-gris-200 p-s-3"
            >
              <span
                data-testid={`pastille-${c.jeton}`}
                aria-hidden="true"
                className="h-12 w-12 shrink-0 rounded-champ border border-gris-200"
                style={{ background: c.hex }}
              />
              <span className="min-w-0">
                <span className="block font-bold">{c.jeton}</span>
                <span className="block text-micro uppercase tracking-wide text-gris-600">
                  {c.hex} · {c.usage}
                </span>
                <span className="block text-petit">
                  {ratio.toFixed(2)}:1 sur {c.sur} — {niveau(ratio)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>

      {/* Typographie */}
      <h2 className="font-display text-display-s mt-s-16">Typographie</h2>
      <p className="mesure mt-s-2 text-petit text-gris-600">
        Anton pour les titres, toujours en capitales. Inter pour tout le reste. Aucun texte courant
        sous 16 px sur le site public ; 18 px sur les pages candidates et de vote.
      </p>
      <div className="mt-s-6 space-y-s-4">
        {ECHELLE.map((e) => (
          <div key={e.jeton} className="border-t-2 border-gris-100 pt-s-3">
            <span className="text-micro uppercase tracking-wide text-gris-600">{e.jeton}</span>
            <p className={`font-display ${e.classe}`}>{e.exemple}</p>
          </div>
        ))}
        <div className="border-t-2 border-gris-100 pt-s-3">
          <span className="text-micro uppercase tracking-wide text-gris-600">corps-l · 18 px</span>
          <p className="mesure text-corps-l">
            Regarde sa vidéo de vente et choisis ta Splendide. C’est gratuit, et tu peux voter une
            fois par catégorie et par jour.
          </p>
        </div>
        <div className="border-t-2 border-gris-100 pt-s-3">
          <span className="text-micro uppercase tracking-wide text-gris-600">corps-m · 16 px</span>
          <p className="mesure">
            Splendide Compétition récompense les meilleures vendeuses de Côte d’Ivoire. Ce n’est pas
            un concours de beauté : on y juge la vente, la compétence et l’autonomie.
          </p>
        </div>
      </div>

      {/* Formats */}
      <h2 className="font-display text-display-s mt-s-16">Montants et dates</h2>
      <p className="mesure mt-s-2 text-petit text-gris-600">
        Espaces insécables dans les montants, fuseau d’Abidjan pour toutes les dates : c’est lui qui
        définit le « jour de vote ».
      </p>
      <dl className="mt-s-6 grid grid-cols-1 gap-s-4 xs:grid-cols-2">
        {[
          ['Prix principal', formatFcfa(1_000_000)],
          ['Prime de participation', formatFcfa(60_000)],
          ['Chiffre d’affaires 2025', formatFcfaCompact(5_500_000)],
          ['Ouverture des votes', dateHeure(maintenant)],
          ['Date longue', dateLongue(maintenant)],
        ].map(([cle, valeur]) => (
          <div key={cle} className="rounded-champ bg-gris-50 p-s-4">
            <dt className="text-micro uppercase tracking-wide text-gris-600">{cle}</dt>
            <dd className="font-display text-titre-m mt-s-1">{valeur}</dd>
          </div>
        ))}
      </dl>

      {/* Registre sombre */}
      <h2 className="font-display text-display-s mt-s-16">Registre partenaires</h2>
      <div className="mt-s-6 rounded-bloc bg-nuit-900 p-s-8 text-gris-300">
        <p className="surtitre text-rose-300">Dossier de partenariat</p>
        <p className="font-display text-display-s mt-s-3 text-white">
          Associez votre marque à la première compétition commerciale féminine de Côte d’Ivoire
        </p>
        <p className="mesure mt-s-4">
          Vouvoiement, fond sombre, chiffres sourcés : c’est le seul registre de la page partenaire
          et du kit presse.
        </p>
      </div>

      <p className="mt-s-16 text-petit text-gris-600">
        Prochaine étape : lot 1 — modèle de données, migrations SQL, jeu de données, puis
        <code className="ml-1">Header</code> et <code>Footer</code>.
      </p>
    </main>
  );
}
