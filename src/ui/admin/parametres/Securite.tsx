import clsx from 'clsx';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { dateHeure } from '@/lib/format/date';
import type { Compte, EtatAudit } from '@/modules/admin/comptes';
import { BadgeEtat } from '@/ui/primitives/Badge';

const CHAMP = 'mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-3';
const BOUTON =
  'min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white';
const BOUTON_SOBRE = 'min-h-[48px] rounded-pilule border-2 border-noir px-s-6 font-bold';

/** Sécurité : ce qui protège mon accès, puis ce que le site garantit.
 *
 *  Les deux protections personnelles — mot de passe et second facteur — sont
 *  ici, et non dans Mon profil : ce ne sont pas des traits d'identité, et on
 *  les règle au moment où l'on regarde l'état de la sécurité. Le reste est en
 *  lecture, avec une seule action : rejouer la chaîne du journal. La
 *  vérification du vote, elle, se règle dans Éditions, là où elle s'applique ;
 *  on la montre ici pour qu'un oubli se voie, pas pour la dupliquer. */
export function PanneauSecurite({
  compte,
  secondFacteurAttendu,
  cleEnAttente,
  gardeFous,
  sansSecondFacteur,
  audit,
  peutVerifier,
  dureeSessionHeures,
  longueurMotDePasse,
}: {
  /** Le compte connecté : les deux premières sections agissent sur lui. */
  compte: Compte;
  /** Vrai quand le rôle exige un second facteur en production. */
  secondFacteurAttendu: boolean;
  /** Clé préparée mais pas encore confirmée par un code. */
  cleEnAttente: { secret: string; url: string } | null;
  /** Garde-fous désactivés sur l'édition pilotée. */
  gardeFous: string[];
  /** Comptes sensibles encore sans second facteur. */
  sansSecondFacteur: Compte[];
  audit: EtatAudit;
  peutVerifier: boolean;
  dureeSessionHeures: number;
  longueurMotDePasse: number;
}) {
  return (
    <div className="mt-s-8 grid gap-s-6 lg:grid-cols-2 [&>section]:min-w-0">
      {/* Mon mot de passe */}
      <section className="rounded-bloc border border-gris-200 bg-white p-s-6">
        <h2 className="font-display text-titre-m">Mon mot de passe</h2>
        <form method="post" action="/admin/actions/profil" className="mt-s-5">
          <input type="hidden" name="intention" value="motDePasse" />
          <div className="grid gap-s-4 sm:grid-cols-3">
            <div>
              <label htmlFor="actuel" className="block font-bold">
                Mot de passe actuel
              </label>
              <input
                id="actuel"
                name="actuel"
                type="password"
                required
                autoComplete="current-password"
                className={CHAMP}
              />
            </div>
            <div>
              <label htmlFor="nouveau" className="block font-bold">
                Nouveau
              </label>
              <input
                id="nouveau"
                name="nouveau"
                type="password"
                required
                minLength={longueurMotDePasse}
                autoComplete="new-password"
                className={CHAMP}
              />
            </div>
            <div>
              <label htmlFor="confirmation" className="block font-bold">
                Nouveau, à nouveau
              </label>
              <input
                id="confirmation"
                name="confirmation"
                type="password"
                required
                minLength={longueurMotDePasse}
                autoComplete="new-password"
                className={CHAMP}
              />
            </div>
          </div>
          <p className="mt-s-3 text-petit text-gris-600">
            Au moins {longueurMotDePasse} caractères. Une phrase dont vous vous souvenez vaut
            mieux qu’un mot court avec des symboles.
          </p>
          <button type="submit" className={`mt-s-5 ${BOUTON}`}>
            Changer le mot de passe
          </button>
        </form>
      </section>

      {/* Mon second facteur */}
      <section className="rounded-bloc border border-gris-200 bg-white p-s-6">
        <div className="flex flex-wrap items-start justify-between gap-s-3">
          <h2 className="font-display text-titre-m">Mon second facteur</h2>
          {compte.deuxFacteursActif ? (
            <BadgeEtat ton="succes">Actif</BadgeEtat>
          ) : secondFacteurAttendu ? (
            <BadgeEtat ton="avert">À activer avant la mise en ligne</BadgeEtat>
          ) : (
            <BadgeEtat>Inactif</BadgeEtat>
          )}
        </div>

        {compte.deuxFacteursActif ? (
          <>
            <p className="mesure mt-s-4 flex items-start gap-s-3">
              <ShieldCheck
                size={20}
                strokeWidth={2}
                aria-hidden="true"
                className="mt-1 shrink-0 text-succes"
              />
              <span>
                Un code à six chiffres est demandé à chaque connexion, en plus du mot de passe.
              </span>
            </p>
            <form method="post" action="/admin/actions/profil" className="mt-s-5">
              <input type="hidden" name="intention" value="deuxFacteursDesactiver" />
              <label htmlFor="motDePasseDesactivation" className="block font-bold">
                Pour désactiver, saisissez votre mot de passe
              </label>
              <input
                id="motDePasseDesactivation"
                name="motDePasse"
                type="password"
                required
                autoComplete="current-password"
                className={`${CHAMP} max-w-[320px]`}
              />
              <button type="submit" className={`mt-s-4 block ${BOUTON_SOBRE}`}>
                Désactiver le second facteur
              </button>
            </form>
          </>
        ) : cleEnAttente ? (
          <>
            <p className="mesure mt-s-4">
              Ajoutez cette clé dans votre application d’authentification (Google Authenticator,
              Aegis, 1Password…), puis saisissez le code qu’elle affiche. Tant que le code n’est
              pas confirmé, votre connexion continue de fonctionner sans.
            </p>
            {/* `break-all` plutôt qu'un défilement : une clé de 32 caractères
                sans espace élargirait sinon toute la colonne à 360 px. */}
            <p className="mt-s-4 break-all rounded-champ bg-gris-50 p-s-4 font-mono text-petit">
              {cleEnAttente.secret}
            </p>
            <p className="mt-s-3 text-petit">
              <a href={cleEnAttente.url} className="font-bold text-rose-600 underline">
                Ouvrir directement dans l’application
              </a>{' '}
              <span className="text-gris-600">
                — sur le téléphone où elle est installée. Ne transmettez cette clé à personne.
              </span>
            </p>

            <form method="post" action="/admin/actions/profil" className="mt-s-5">
              <input type="hidden" name="intention" value="deuxFacteursActiver" />
              <label htmlFor="code" className="block font-bold">
                Code à six chiffres
              </label>
              <input
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9 ]{6,9}"
                required
                placeholder="123456"
                className={`${CHAMP} max-w-[200px] font-mono tracking-[0.3em]`}
              />
              <button type="submit" className={`mt-s-4 block ${BOUTON}`}>
                Activer le second facteur
              </button>
            </form>

            <form method="post" action="/admin/actions/profil" className="mt-s-4">
              <input type="hidden" name="intention" value="deuxFacteursPreparer" />
              <button type="submit" className="min-h-cible font-bold text-rose-600 underline">
                Fabriquer une autre clé
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="mesure mt-s-4 flex items-start gap-s-3">
              {secondFacteurAttendu && (
                <ShieldAlert
                  size={20}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="mt-1 shrink-0 text-avert-600"
                />
              )}
              <span>
                {secondFacteurAttendu
                  ? 'Votre rôle peut ouvrir, fermer et invalider des votes : le second facteur est obligatoire avant la mise en ligne du site.'
                  : 'Le mot de passe seul suffit pour l’instant à vous connecter.'}
              </span>
            </p>
            <form method="post" action="/admin/actions/profil" className="mt-s-5">
              <input type="hidden" name="intention" value="deuxFacteursPreparer" />
              <button type="submit" className={BOUTON}>
                Préparer une clé
              </button>
            </form>
          </>
        )}
      </section>

      {/* Avant la mise en ligne */}
      <section
        className={clsx(
          'p-s-6 lg:col-span-2',
          gardeFous.length > 0
            ? 'rounded-bloc border-2 border-avert-500 bg-avert-50'
            : 'rounded-bloc border border-gris-200 bg-white',
        )}
      >
        <h2 className="font-display text-titre-m">Avant la mise en ligne</h2>
        {gardeFous.length === 0 ? (
          <p className="mesure mt-s-3">
            Aucun garde-fou désactivé sur l’édition pilotée. Le vote demande un code, et les
            comptes sensibles ont leur second facteur.
          </p>
        ) : (
          <>
            <ul className="mt-s-3 list-disc space-y-s-2 pl-s-6 text-avert-900">
              {gardeFous.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
            <p className="mt-s-4 text-petit text-avert-900">
              Le vote par code se rallume dans Éditions → Règles de vote. Le second facteur
              s’active compte par compte, chacun depuis cet écran.
            </p>
          </>
        )}
      </section>

      {/* Second facteur dans l'équipe */}
      <section className="rounded-bloc border border-gris-200 bg-white p-s-6">
        <h2 className="font-display text-titre-m">Second facteur dans l’équipe</h2>
        <p className="mesure mt-s-3">
          Il est obligatoire pour les rôles qui peuvent ouvrir, fermer et invalider des votes :
          super-admin et modérateur des votes. Chacun l’active lui-même, ci-dessus — personne, pas
          même un super-admin, ne peut poser le second facteur d’un autre compte.
        </p>
        {sansSecondFacteur.length === 0 ? (
          <p className="mt-s-4 font-bold text-succes-900">
            Tous les comptes sensibles actifs en ont un.
          </p>
        ) : (
          <ul className="mt-s-4 space-y-s-2">
            {sansSecondFacteur.map((c) => (
              <li key={c.id} className="rounded-champ bg-avert-50 p-s-3 text-avert-900">
                <span className="font-bold">{c.nom}</span> · {c.email}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Journal d'audit */}
      <section className="rounded-bloc border border-gris-200 bg-white p-s-6">
        <h2 className="font-display text-titre-m">Journal d’audit</h2>
        <p className="mesure mt-s-3">
          Chaque action sensible y est écrite, en ajout seul : le rôle applicatif n’a ni le droit
          de modifier ni celui de supprimer une ligne. Chaque ligne porte le hachage de la
          précédente, donc une ligne retirée ou retouchée casse la chaîne.
        </p>

        <dl className="mt-s-5 grid gap-s-4 sm:grid-cols-3">
          <div className="border-t-2 border-rose-500 pt-s-3">
            <dt className="surtitre text-gris-600">Lignes</dt>
            <dd className="mt-s-1 font-display text-titre-m">{audit.lignes.toLocaleString('fr-FR')}</dd>
          </div>
          <div className="border-t-2 border-rose-500 pt-s-3">
            <dt className="surtitre text-gris-600">Dernière écriture</dt>
            <dd className="mt-s-1 font-bold">
              {audit.derniereLe ? dateHeure(audit.derniereLe) : '—'}
            </dd>
          </div>
          <div className="border-t-2 border-rose-500 pt-s-3">
            <dt className="surtitre text-gris-600">Racine</dt>
            <dd className="mt-s-1 break-all font-mono text-petit">
              {audit.racine ? `${audit.racine.slice(0, 16)}…` : '—'}
            </dd>
          </div>
        </dl>

        {peutVerifier ? (
          <form method="post" action="/admin/actions/audit" className="mt-s-5">
            <button
              type="submit"
              className="min-h-[48px] rounded-pilule border-2 border-noir px-s-6 font-bold"
            >
              Vérifier la chaîne
            </button>
            <p className="mt-s-3 text-petit text-gris-600">
              Même vérification que <code>pnpm verif-audit</code>. À faire avant toute publication
              de résultats.
            </p>
          </form>
        ) : (
          <p className="mt-s-5 text-petit text-gris-600">
            Seuls le super-admin et le modérateur des votes peuvent vérifier la chaîne.
          </p>
        )}
      </section>

      {/* Règles en vigueur */}
      <section className="rounded-bloc border border-gris-200 bg-white p-s-6 lg:col-span-2">
        <h2 className="font-display text-titre-m">Règles en vigueur</h2>
        <ul className="mesure mt-s-4 space-y-s-3">
          <li>
            <span className="font-bold">Mot de passe</span> — au moins {longueurMotDePasse}{' '}
            caractères, haché avec argon2. Jamais stocké en clair, jamais affiché, jamais écrit au
            journal.
          </li>
          <li>
            <span className="font-bold">Session du back-office</span> — {dureeSessionHeures} h, dans
            un cookie signé, limité au chemin <code>/admin</code>. La session du jury est séparée et
            ne donne accès à rien d’autre que la notation.
          </li>
          <li>
            <span className="font-bold">Mots de confirmation</span> —{' '}
            <code>CLOTURER</code> pour fermer les votes ou clore la notation,{' '}
            <code>PUBLIER</code> pour proclamer les résultats, <code>RETIRER</code> pour retirer une
            édition du site. Une action irréversible ne part jamais d’un seul clic.
          </li>
          <li>
            <span className="font-bold">Mot de passe oublié</span> — un super-admin le réinitialise
            depuis l’onglet Utilisateurs. Le mot de passe provisoire part par courriel : il ne
            s’affiche jamais sur l’écran de celui qui le déclenche.
          </li>
          <li>
            <span className="font-bold">Numéros des votantes</span> — hachés avec clé. Les écrans et
            les exports n’en montrent que les quatre derniers chiffres.
          </li>
        </ul>
      </section>
    </div>
  );
}
