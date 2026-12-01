import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import { Pencil, Trash2 } from 'lucide-react';
import type { Partenaire, TypePartenaire } from '@/modules/admin/partenaires';
import { BadgeEtat } from '@/ui/primitives/Badge';

const CHAMP = 'mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-3';
const BOUTON =
  'min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white';
const LIEN_ACTION =
  'inline-flex min-h-cible items-center gap-s-2 whitespace-nowrap font-bold text-rose-600 underline';

/** Vignette d'un logo. Tuile blanche, car les logos fournis ont presque tous un
 *  fond blanc : sur un fond gris, ils porteraient un carré visible. */
function Vignette({ logoUrl, nom }: { logoUrl: string | null; nom: string }) {
  if (!logoUrl) {
    return (
      <span className="flex h-12 w-20 shrink-0 items-center justify-center rounded-champ border border-dashed border-gris-400 text-micro text-gris-600">
        sans logo
      </span>
    );
  }
  return (
    <span className="flex h-12 w-20 shrink-0 items-center justify-center rounded-champ border border-gris-200 bg-white px-s-2">
      <Image
        src={logoUrl}
        alt={`Logo de ${nom}`}
        width={160}
        height={80}
        unoptimized
        className="max-h-10 w-auto max-w-full object-contain"
      />
    </span>
  );
}

/** Les partenaires : une liste unique, affichée partout sur le site.
 *
 *  Le tableau donne l'état de chaque partenaire et porte l'édition rapide de
 *  l'ordre et du rôle affiché. Modifier (identité, type, site, logo) et
 *  supprimer ouvrent un panneau sous la liste — une adresse, pas une fenêtre
 *  JavaScript : l'écran reste utilisable sans script et le lien se partage. */
export function PanneauPartenaires({
  liste,
  types,
  peutGerer,
  logoMaxOctets,
  typesImage,
  enEdition,
  enSuppression,
}: {
  liste: Partenaire[];
  types: { cle: TypePartenaire; libelle: string; detail: string }[];
  peutGerer: boolean;
  logoMaxOctets: number;
  typesImage: string[];
  enEdition: Partenaire | null;
  enSuppression: Partenaire | null;
}) {
  const libelle = (type: string) => types.find((t) => t.cle === type)?.libelle ?? type;
  const sansLogo = liste.filter((p) => !p.logoUrl).length;

  return (
    // Empilement vertical simple, pas une grille : une piste de grille `auto`
    // se dimensionne sur le min-content de son contenu, et un tableau large la
    // ferait déborder à 360 px.
    <div className="mt-s-8 space-y-s-8 [&>section]:min-w-0">
      <section>
        <p className="text-petit text-gris-600">
          {liste.length} partenaire(s) dans la liste
          {sansLogo > 0 ? ` · ${sansLogo} sans logo` : ''}. Ils s’affichent dans l’ordre
          ci-dessous ; seuls les institutionnels apparaissent dans le pied de page.
        </p>

        {liste.length === 0 ? (
          <p className="mt-s-5 rounded-bloc border border-gris-200 bg-white p-s-6 text-gris-600">
            Aucun partenaire : l’accueil et le pied de page n’affichent donc aucun logo. Ajoutez-en
            un ci-dessous.
          </p>
        ) : (
          <div className="mt-s-5 overflow-x-auto rounded-bloc border border-gris-200 bg-white">
            <table className="w-full min-w-[920px] border-collapse">
              <caption className="sr-only">
                Partenaires, leur type, leur ordre d’affichage et leur rôle
              </caption>
              <thead>
                <tr className="border-b border-gris-200 text-left">
                  {['Logo', 'Partenaire', 'Type', 'Ordre et rôle affiché', 'Site', 'Actions'].map(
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
                {liste.map((p) => (
                  <tr
                    key={p.id}
                    className={clsx(
                      'border-b border-gris-100 last:border-0',
                      enEdition?.id === p.id && 'bg-rose-50',
                    )}
                  >
                    <td className="px-s-4 py-s-3">
                      <Vignette logoUrl={p.logoUrl} nom={p.nom} />
                    </td>
                    <td className="px-s-4 py-s-3">
                      <span className="block font-bold">{p.nom}</span>
                      {p.description && (
                        <span className="block max-w-[280px] text-petit text-gris-600">
                          {p.description}
                        </span>
                      )}
                    </td>
                    <td className="px-s-4 py-s-3">
                      <BadgeEtat>{libelle(p.type)}</BadgeEtat>
                    </td>
                    {/* Affichage seul : l'ordre et le rôle se règlent dans la
                        fiche. Un formulaire à champs fixes dans une cellule de
                        tableau en défilement fait déborder la page à 360 px. */}
                    <td className="px-s-4 py-s-3">
                      <span className="inline-flex items-center gap-s-2">
                        <span className="rounded-pilule bg-gris-100 px-s-2 font-bold tabular-nums">
                          {p.ordre}
                        </span>
                        <span className={p.roleAffiche ? '' : 'text-gris-600'}>
                          {p.roleAffiche ?? 'aucun rôle'}
                        </span>
                      </span>
                    </td>
                    <td className="px-s-4 py-s-3 text-petit">
                      {p.siteUrl ? (
                        <a
                          href={p.siteUrl}
                          rel="noreferrer noopener"
                          target="_blank"
                          className="font-bold text-rose-600 underline"
                        >
                          Ouvrir
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-s-4 py-s-3">
                      {peutGerer ? (
                        <div className="flex flex-wrap items-center gap-x-s-4 gap-y-s-1">
                          <Link href={`/admin/partenaires?modifier=${p.id}`} className={LIEN_ACTION}>
                            <Pencil size={16} strokeWidth={2} aria-hidden="true" />
                            Modifier
                          </Link>
                          <Link
                            href={`/admin/partenaires?supprimer=${p.id}`}
                            className={`${LIEN_ACTION} text-alerte`}
                          >
                            <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                            Supprimer
                          </Link>
                        </div>
                      ) : (
                        <span className="text-petit text-gris-600">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Fiche du partenaire ouvert */}
      {peutGerer && enEdition && (
        <section
          aria-labelledby="titre-fiche-partenaire"
          className="rounded-bloc border-2 border-rose-500 bg-white p-s-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-s-3">
            <h2 id="titre-fiche-partenaire" className="font-display text-titre-m">
              Modifier {enEdition.nom}
            </h2>
            <Link href="/admin/partenaires" className="min-h-cible font-bold text-rose-600 underline">
              Fermer
            </Link>
          </div>

          <div className="mt-s-5 grid gap-s-6 lg:grid-cols-2">
            <form method="post" action="/admin/actions/partenaire">
              <input type="hidden" name="intention" value="modifier" />
              <input type="hidden" name="partenaireId" value={enEdition.id} />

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
                  <label htmlFor="fiche-type" className="block font-bold">
                    Type
                  </label>
                  <select id="fiche-type" name="type" defaultValue={enEdition.type} className={CHAMP}>
                    {types.map((t) => (
                      <option key={t.cle} value={t.cle}>
                        {t.libelle}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="fiche-role" className="block font-bold">
                    Rôle affiché
                  </label>
                  <input
                    id="fiche-role"
                    name="roleAffiche"
                    type="text"
                    placeholder="Parrain, mentor…"
                    defaultValue={enEdition.roleAffiche ?? ''}
                    className={CHAMP}
                  />
                </div>
                <div>
                  <label htmlFor="fiche-ordre" className="block font-bold">
                    Ordre d’affichage
                  </label>
                  <input
                    id="fiche-ordre"
                    name="ordre"
                    type="number"
                    min={0}
                    max={999}
                    defaultValue={enEdition.ordre}
                    className={CHAMP}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="fiche-site" className="block font-bold">
                    Site
                  </label>
                  <input
                    id="fiche-site"
                    name="siteUrl"
                    type="url"
                    inputMode="url"
                    placeholder="https://"
                    defaultValue={enEdition.siteUrl ?? ''}
                    className={CHAMP}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="fiche-description" className="block font-bold">
                    Description
                  </label>
                  <textarea
                    id="fiche-description"
                    name="description"
                    rows={2}
                    defaultValue={enEdition.description ?? ''}
                    className="mt-s-2 w-full rounded-champ border-2 border-gris-200 bg-white p-s-3"
                  />
                </div>
              </div>

              <button type="submit" className={`mt-s-5 ${BOUTON}`}>
                Enregistrer
              </button>
            </form>

            <div className="lg:border-l lg:border-gris-200 lg:pl-s-6">
              <p className="font-bold">Son logo</p>
              <div className="mt-s-3 flex flex-wrap items-center gap-s-4">
                <Vignette logoUrl={enEdition.logoUrl} nom={enEdition.nom} />

                <form
                  method="post"
                  action="/admin/actions/partenaire"
                  encType="multipart/form-data"
                  className="min-w-0 flex-1"
                >
                  <input type="hidden" name="intention" value="logo" />
                  <input type="hidden" name="partenaireId" value={enEdition.id} />
                  <label htmlFor="logo" className="block font-bold">
                    {enEdition.logoUrl ? 'Remplacer le logo' : 'Choisir un logo'}
                  </label>
                  <input
                    id="logo"
                    name="logo"
                    type="file"
                    accept={typesImage.join(',')}
                    required
                    className="mt-s-2 block w-full cursor-pointer rounded-champ border-2 border-gris-200 p-s-3 file:mr-s-3 file:min-h-cible file:cursor-pointer file:rounded-pilule file:border-0 file:bg-noir file:px-s-4 file:font-bold file:text-white"
                  />
                  <p className="mt-s-2 text-petit text-gris-600">
                    JPEG, PNG ou WebP, {logoMaxOctets / 1024 / 1024} Mo maximum. Pas de SVG : un
                    fichier vectoriel peut porter du script, il passe par un développeur.
                    Préférez un fond transparent ou blanc.
                  </p>
                  <button type="submit" className={`mt-s-4 ${BOUTON}`}>
                    Envoyer
                  </button>
                </form>
              </div>

              {enEdition.logoUrl && (
                <form method="post" action="/admin/actions/partenaire" className="mt-s-4">
                  <input type="hidden" name="intention" value="logoRetirer" />
                  <input type="hidden" name="partenaireId" value={enEdition.id} />
                  <button type="submit" className="min-h-cible font-bold text-rose-600 underline">
                    Retirer le logo
                  </button>
                  {!enEdition.logoTeleverse && (
                    <span className="ml-s-3 text-petit text-gris-600">
                      Ce logo vient de <code>public/</code> : le retirer vide la fiche, pas le
                      dossier.
                    </span>
                  )}
                </form>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Confirmation de suppression */}
      {peutGerer && enSuppression && (
        <section
          aria-labelledby="titre-suppression-partenaire"
          className="rounded-bloc border-2 border-alerte bg-alerte-50 p-s-6"
        >
          <h2
            id="titre-suppression-partenaire"
            className="font-display text-titre-m text-alerte-900"
          >
            Supprimer {enSuppression.nom} ?
          </h2>
          <p className="mesure mt-s-3 text-alerte-900">
            La suppression retire ce partenaire du site entier, archives comprises. Elle est
            définitive.
          </p>

          <form method="post" action="/admin/actions/partenaire" className="mt-s-5">
            <input type="hidden" name="intention" value="supprimer" />
            <input type="hidden" name="partenaireId" value={enSuppression.id} />
            <label htmlFor="confirmation-partenaire" className="block font-bold text-alerte-900">
              Saisissez SUPPRIMER pour confirmer
            </label>
            <input
              id="confirmation-partenaire"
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
              <Link
                href="/admin/partenaires"
                className="min-h-cible font-bold text-alerte-900 underline"
              >
                Annuler
              </Link>
            </div>
          </form>
        </section>
      )}

      {/* Création */}
      {peutGerer && (
        <section className="rounded-bloc border-2 border-gris-200 bg-white p-s-6">
          <h2 className="font-display text-titre-m">Ajouter un partenaire</h2>
          <p className="mt-s-2 text-petit text-gris-600">
            Le logo s’ajoute ensuite, depuis sa fiche. Un partenaire sans logo s’affiche par son
            nom : le site ne laisse jamais un trou.
          </p>

          <form method="post" action="/admin/actions/partenaire" className="mt-s-5">
            <input type="hidden" name="intention" value="creer" />
            <div className="grid gap-s-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="nouveau-nom" className="block font-bold">
                  Nom
                </label>
                <input id="nouveau-nom" name="nom" type="text" required className={CHAMP} />
              </div>
              <div>
                <label htmlFor="nouveau-type" className="block font-bold">
                  Type
                </label>
                <select id="nouveau-type" name="type" defaultValue="sponsor_epreuve" className={CHAMP}>
                  {types.map((t) => (
                    <option key={t.cle} value={t.cle}>
                      {t.libelle}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="nouveau-role" className="block font-bold">
                  Rôle affiché
                </label>
                <input
                  id="nouveau-role"
                  name="roleAffiche"
                  type="text"
                  placeholder="Parrain, mentor…"
                  className={CHAMP}
                />
              </div>
              <div>
                <label htmlFor="nouveau-site" className="block font-bold">
                  Site
                </label>
                <input
                  id="nouveau-site"
                  name="siteUrl"
                  type="url"
                  inputMode="url"
                  placeholder="https://"
                  className={CHAMP}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <label htmlFor="nouvelle-description" className="block font-bold">
                  Description
                </label>
                <input
                  id="nouvelle-description"
                  name="description"
                  type="text"
                  className={CHAMP}
                />
              </div>
            </div>

            <ul className="mt-s-4 grid gap-s-1 text-petit text-gris-600 lg:grid-cols-3">
              {types.map((t) => (
                <li key={t.cle}>
                  <span className="font-bold">{t.libelle}</span> — {t.detail}
                </li>
              ))}
            </ul>

            <button type="submit" className={`mt-s-5 ${BOUTON}`}>
              Ajouter à la liste
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
