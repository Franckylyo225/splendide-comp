import Link from 'next/link';
import clsx from 'clsx';
import { KeyRound, Pencil, Trash2 } from 'lucide-react';
import { dateHeure } from '@/lib/format/date';
import { Avatar } from '@/ui/admin/Avatar';
import type { Compte, TracesCompte } from '@/modules/admin/comptes';
import { BadgeEtat } from '@/ui/primitives/Badge';

const CHAMP = 'mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-3';
const BOUTON =
  'min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white';
const BOUTON_SOBRE = 'min-h-[48px] rounded-pilule border-2 border-noir px-s-5 font-bold';
const LIEN_ACTION =
  'inline-flex min-h-cible items-center gap-s-2 whitespace-nowrap font-bold text-rose-600 underline';

const ONGLET = '/admin/parametres?onglet=utilisateurs';

/** Les comptes du back-office : une liste, et les actions qui vont avec.
 *
 *  Le tableau donne l'état de chaque compte d'un coup d'œil et porte les deux
 *  gestes rapides : changer le rôle, ouvrir la fiche. Modifier et supprimer
 *  ouvrent un panneau sous la liste — une adresse, pas une fenêtre
 *  JavaScript : l'écran reste utilisable sans script et le lien se partage. */
export function PanneauUtilisateurs({
  comptes,
  moiId,
  peutGerer,
  roles,
  longueurMotDePasse,
  enEdition,
  enSuppression,
}: {
  comptes: Compte[];
  moiId: string;
  peutGerer: boolean;
  roles: { cle: string; libelle: string; detail: string }[];
  longueurMotDePasse: number;
  /** Compte dont la fiche est ouverte sous la liste. */
  enEdition: Compte | null;
  /** Compte dont la suppression est à confirmer, et ce qu'il laisse derrière. */
  enSuppression: { compte: Compte; traces: TracesCompte } | null;
}) {
  const libelle = (role: string) => roles.find((r) => r.cle === role)?.libelle ?? role;
  const actifs = comptes.filter((c) => !c.desactiveLe);

  return (
    <div className="mt-s-8">
      <p className="text-petit text-gris-600">
        {actifs.length} compte(s) actif(s) sur {comptes.length}.
        {!peutGerer && ' Seul le super-admin peut en créer ou en modifier.'}
      </p>

      {/* Liste */}
      <section className="mt-s-5 overflow-x-auto rounded-bloc border border-gris-200 bg-white">
        <table className="w-full min-w-[900px] border-collapse">
          <caption className="sr-only">
            Comptes du back-office, leur rôle et leur état d’accès
          </caption>
          <thead>
            <tr className="border-b border-gris-200 text-left">
              {['Compte', 'Rôle', 'Second facteur', 'Dernière connexion', 'État', 'Actions'].map(
                (t) => (
                  <th
                    key={t}
                    scope="col"
                    className="px-s-4 py-s-3 text-micro uppercase tracking-wide text-gris-600"
                  >
                    {t}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {comptes.map((c) => {
              const moi = c.id === moiId;
              return (
                <tr
                  key={c.id}
                  className={clsx(
                    'border-b border-gris-100 last:border-0',
                    c.desactiveLe && 'bg-gris-50 text-gris-600',
                    enEdition?.id === c.id && 'bg-rose-50',
                  )}
                >
                  <td className="px-s-4 py-s-3">
                    <span className="flex items-center gap-s-3">
                      <Avatar photoUrl={c.photoUrl} nom={c.nom} taille={40} />
                      <span className="min-w-0">
                        <span className="block font-bold">
                          {c.nom}
                          {moi && (
                            <span className="ml-s-2 text-petit font-normal text-gris-600">
                              (vous)
                            </span>
                          )}
                        </span>
                        <span className="block text-petit text-gris-600">{c.email}</span>
                      </span>
                    </span>
                  </td>

                  {/* Rôle : modifiable sur place, c'est le réglage le plus courant. */}
                  <td className="px-s-4 py-s-3">
                    {peutGerer ? (
                      <form
                        method="post"
                        action="/admin/actions/compte"
                        className="flex items-center gap-s-2"
                      >
                        <input type="hidden" name="intention" value="role" />
                        <input type="hidden" name="utilisateurId" value={c.id} />
                        <label htmlFor={`role-${c.id}`} className="sr-only">
                          Rôle de {c.nom}
                        </label>
                        <select
                          id={`role-${c.id}`}
                          name="role"
                          defaultValue={c.role}
                          disabled={moi}
                          className="min-h-cible rounded-champ border-2 border-gris-200 bg-white px-s-2 disabled:bg-gris-50 disabled:text-gris-600"
                        >
                          {roles.map((r) => (
                            <option key={r.cle} value={r.cle}>
                              {r.libelle}
                            </option>
                          ))}
                        </select>
                        {!moi && (
                          <button
                            type="submit"
                            className="min-h-cible rounded-pilule border-2 border-noir px-s-4 font-bold"
                          >
                            Changer
                          </button>
                        )}
                      </form>
                    ) : (
                      <BadgeEtat>{libelle(c.role)}</BadgeEtat>
                    )}
                  </td>

                  <td className="px-s-4 py-s-3">
                    {c.deuxFacteursActif ? (
                      <BadgeEtat ton="succes">Actif</BadgeEtat>
                    ) : (
                      <BadgeEtat ton="avert">Absent</BadgeEtat>
                    )}
                  </td>

                  <td className="px-s-4 py-s-3 text-petit">
                    {c.derniereConnexionLe ? dateHeure(c.derniereConnexionLe) : 'jamais'}
                  </td>

                  <td className="px-s-4 py-s-3">
                    {c.desactiveLe ? (
                      <BadgeEtat ton="alerte">Accès coupé</BadgeEtat>
                    ) : (
                      <BadgeEtat ton="succes">Actif</BadgeEtat>
                    )}
                  </td>

                  <td className="px-s-4 py-s-3">
                    {peutGerer ? (
                      <div className="flex flex-wrap items-center gap-x-s-4 gap-y-s-1">
                        <Link href={`${ONGLET}&modifier=${c.id}`} className={LIEN_ACTION}>
                          <Pencil size={16} strokeWidth={2} aria-hidden="true" />
                          Modifier
                        </Link>
                        {moi ? (
                          <span className="whitespace-nowrap text-petit text-gris-600">
                            votre compte
                          </span>
                        ) : (
                          <Link
                            href={`${ONGLET}&supprimer=${c.id}`}
                            className={`${LIEN_ACTION} text-alerte`}
                          >
                            <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                            Supprimer
                          </Link>
                        )}
                      </div>
                    ) : (
                      <span className="text-petit text-gris-600">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* Fiche du compte ouvert */}
      {peutGerer && enEdition && (
        <section
          id="fiche"
          aria-labelledby="titre-fiche"
          className="mt-s-8 rounded-bloc border-2 border-rose-500 bg-white p-s-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-s-3">
            <h2 id="titre-fiche" className="font-display text-titre-m">
              Modifier {enEdition.nom}
            </h2>
            <Link href={ONGLET} className="min-h-cible font-bold text-rose-600 underline">
              Fermer
            </Link>
          </div>

          <div className="mt-s-5 grid gap-s-6 lg:grid-cols-2">
            <form method="post" action="/admin/actions/compte">
              <input type="hidden" name="intention" value="modifier" />
              <input type="hidden" name="utilisateurId" value={enEdition.id} />

              <div className="grid gap-s-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="fiche-nom" className="block font-bold">
                    Nom
                  </label>
                  <input
                    id="fiche-nom"
                    name="nom"
                    type="text"
                    required
                    defaultValue={enEdition.nom}
                    className={CHAMP}
                  />
                </div>
                <div>
                  <label htmlFor="fiche-email" className="block font-bold">
                    Adresse e-mail
                  </label>
                  <input
                    id="fiche-email"
                    name="email"
                    type="email"
                    required
                    defaultValue={enEdition.email}
                    className={CHAMP}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="fiche-role" className="block font-bold">
                    Rôle
                  </label>
                  <select
                    id="fiche-role"
                    name="role"
                    defaultValue={enEdition.role}
                    disabled={enEdition.id === moiId}
                    className={`${CHAMP} disabled:bg-gris-50 disabled:text-gris-600`}
                  >
                    {roles.map((r) => (
                      <option key={r.cle} value={r.cle}>
                        {r.libelle}
                      </option>
                    ))}
                  </select>
                  <p className="mt-s-2 text-petit text-gris-600">
                    {enEdition.id === moiId
                      ? 'Votre propre rôle ne se modifie pas d’ici : c’est ce qui évite de se retrouver dehors.'
                      : roles.find((r) => r.cle === enEdition.role)?.detail}
                  </p>
                </div>
              </div>

              <button type="submit" className={`mt-s-5 ${BOUTON}`}>
                Enregistrer
              </button>
            </form>

            {/* Actions qui ne se font pas en saisissant un champ */}
            <div className="space-y-s-5 lg:border-l lg:border-gris-200 lg:pl-s-6">
              <div>
                <p className="font-bold">Mot de passe</p>
                <p className="mt-s-1 text-petit text-gris-600">
                  Un mot de passe provisoire est envoyé à {enEdition.email}. En développement, le
                  message est écrit dans <code>.dev/mail/</code>.
                </p>
                <form method="post" action="/admin/actions/compte" className="mt-s-3">
                  <input type="hidden" name="intention" value="reinitialiser" />
                  <input type="hidden" name="utilisateurId" value={enEdition.id} />
                  <button type="submit" className={`${BOUTON_SOBRE} inline-flex items-center gap-s-2`}>
                    <KeyRound size={18} strokeWidth={2} aria-hidden="true" />
                    Réinitialiser
                  </button>
                </form>
              </div>

              {enEdition.id !== moiId && (
                <>
                  <div>
                    <p className="font-bold">Accès au back-office</p>
                    <p className="mt-s-1 text-petit text-gris-600">
                      {enEdition.desactiveLe
                        ? `Coupé le ${dateHeure(enEdition.desactiveLe)}. Rétablir lui rend l’accès immédiatement.`
                        : 'Couper l’accès déconnecte le compte tout de suite, sans rien perdre de ses écritures.'}
                    </p>
                    <form method="post" action="/admin/actions/compte" className="mt-s-3">
                      <input
                        type="hidden"
                        name="intention"
                        value={enEdition.desactiveLe ? 'reactiver' : 'desactiver'}
                      />
                      <input type="hidden" name="utilisateurId" value={enEdition.id} />
                      <button type="submit" className={BOUTON_SOBRE}>
                        {enEdition.desactiveLe ? 'Rétablir l’accès' : 'Couper l’accès'}
                      </button>
                    </form>
                  </div>

                  <div>
                    <p className="font-bold">Supprimer</p>
                    <p className="mt-s-1 text-petit text-gris-600">
                      Définitif. La coupure d’accès suffit dans presque tous les cas.
                    </p>
                    <Link
                      href={`${ONGLET}&supprimer=${enEdition.id}`}
                      className={`${LIEN_ACTION} mt-s-2 text-alerte`}
                    >
                      <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                      Supprimer ce compte
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Confirmation de suppression */}
      {peutGerer && enSuppression && (
        <section
          id="suppression"
          aria-labelledby="titre-suppression"
          className="mt-s-8 rounded-bloc border-2 border-alerte bg-alerte-50 p-s-6"
        >
          <h2 id="titre-suppression" className="font-display text-titre-m text-alerte-900">
            Supprimer {enSuppression.compte.nom} ?
          </h2>
          <p className="mesure mt-s-3 text-alerte-900">
            {enSuppression.compte.email} · {libelle(enSuppression.compte.role)}. La suppression est
            définitive et ne libère rien d’autre que l’adresse e-mail.
          </p>

          <Traces traces={enSuppression.traces} />

          <form method="post" action="/admin/actions/compte" className="mt-s-5">
            <input type="hidden" name="intention" value="supprimer" />
            <input type="hidden" name="utilisateurId" value={enSuppression.compte.id} />
            <label htmlFor="confirmation-suppression" className="block font-bold text-alerte-900">
              Saisissez SUPPRIMER pour confirmer
            </label>
            <input
              id="confirmation-suppression"
              name="confirmation"
              autoComplete="off"
              placeholder="SUPPRIMER"
              className="mt-s-2 min-h-[48px] w-full max-w-[280px] rounded-champ border-2 border-alerte bg-white px-s-4 font-bold uppercase tracking-wide"
            />
            <div className="mt-s-4 flex flex-wrap items-center gap-s-4">
              <button
                type="submit"
                className="min-h-[48px] rounded-pilule bg-alerte px-s-6 font-bold uppercase tracking-wide text-white"
              >
                Supprimer définitivement
              </button>
              <Link href={ONGLET} className="min-h-cible font-bold text-alerte-900 underline">
                Annuler
              </Link>
            </div>
          </form>
        </section>
      )}

      {/* Création */}
      {peutGerer && (
        <section className="mt-s-8 rounded-bloc border-2 border-gris-200 bg-white p-s-6">
          <h2 className="font-display text-titre-m">Ajouter un compte</h2>
          <p className="mt-s-2 text-petit text-gris-600">
            Le mot de passe initial se transmet de visu, et la personne le change depuis Mon
            profil. Un compte n’a jamais plus de droits que ce que son rôle exige.
          </p>

          <form method="post" action="/admin/actions/compte" className="mt-s-5">
            <input type="hidden" name="intention" value="creer" />
            <div className="grid gap-s-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="nouveau-nom" className="block font-bold">
                  Nom
                </label>
                <input id="nouveau-nom" name="nom" type="text" required className={CHAMP} />
              </div>
              <div>
                <label htmlFor="nouveau-email" className="block font-bold">
                  Adresse e-mail
                </label>
                <input id="nouveau-email" name="email" type="email" required className={CHAMP} />
              </div>
              <div>
                <label htmlFor="nouveau-role" className="block font-bold">
                  Rôle
                </label>
                <select id="nouveau-role" name="role" defaultValue="editeur" className={CHAMP}>
                  {roles.map((r) => (
                    <option key={r.cle} value={r.cle}>
                      {r.libelle}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="nouveau-mot-de-passe" className="block font-bold">
                  Mot de passe initial
                </label>
                <input
                  id="nouveau-mot-de-passe"
                  name="motDePasse"
                  type="password"
                  required
                  minLength={longueurMotDePasse}
                  autoComplete="new-password"
                  className={CHAMP}
                />
              </div>
            </div>

            <ul className="mt-s-4 grid gap-s-1 text-petit text-gris-600 lg:grid-cols-3">
              {roles.map((r) => (
                <li key={r.cle}>
                  <span className="font-bold">{r.libelle}</span> — {r.detail}
                </li>
              ))}
            </ul>

            <button type="submit" className={`mt-s-5 ${BOUTON}`}>
              Créer le compte
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

/** Ce que la suppression laissera derrière elle. Aucune clé étrangère ne relie
 *  ces écritures au compte : elles resteront, en désignant un identifiant qui
 *  n'existe plus. On le dit avant, pas après. */
function Traces({ traces }: { traces: TracesCompte }) {
  const lignes = [
    { n: traces.consentements, texte: 'consentement(s) de candidate saisi(s)' },
    { n: traces.votesInvalides, texte: 'vote(s) invalidé(s)' },
    { n: traces.anomaliesTraitees, texte: 'anomalie(s) de vote traitée(s)' },
    { n: traces.demandesAssignees, texte: 'demande(s) reçue(s) qui lui sont assignées' },
    { n: traces.resultatsPublies, texte: 'résultat(s) publié(s)' },
  ].filter((l) => l.n > 0);

  if (lignes.length === 0) {
    return (
      <p className="mt-s-4 text-petit text-alerte-900">
        Ce compte n’a laissé aucune écriture métier. Seul le journal d’audit garde sa trace
        {traces.lignesDeJournal > 0 ? ` (${traces.lignesDeJournal} ligne(s))` : ''}, et il
        conservera son nom et son rôle.
      </p>
    );
  }

  return (
    <div className="mt-s-4 rounded-champ bg-white p-s-4">
      <p className="font-bold">Ces écritures resteront sans auteur :</p>
      <ul className="mt-s-2 list-disc space-y-s-1 pl-s-6">
        {lignes.map((l) => (
          <li key={l.texte}>
            {l.n} {l.texte}
          </li>
        ))}
      </ul>
      <p className="mt-s-3 text-petit text-gris-600">
        Le journal d’audit, lui, gardera le nom, l’adresse et le rôle du compte supprimé
        {traces.lignesDeJournal > 0 ? `, en plus de ses ${traces.lignesDeJournal} ligne(s)` : ''}.
        Couper l’accès plutôt que supprimer ne perd rien.
      </p>
    </div>
  );
}
