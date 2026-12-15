import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import { Pencil, Trash2, X } from 'lucide-react';
import type { Partenaire, TypePartenaire } from '@/modules/admin/partenaires';
import { BadgeEtat } from '@/ui/primitives/Badge';

const RETOUR = '/admin/partenaires';
const CHAMP = 'mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-3';
const BOUTON =
  'min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white';
const LIEN_ACTION =
  'inline-flex min-h-cible items-center gap-s-2 whitespace-nowrap font-bold text-rose-600 underline';
const FERMER =
  'inline-flex min-h-cible shrink-0 items-center gap-s-2 font-bold text-gris-700 underline';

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

/** Le voile d'un panneau : un lien de retour, pas un bouton.
 *
 *  `aria-hidden` + `tabIndex={-1}` parce que c'est une commodité à la souris et
 *  rien d'autre : au clavier, « Fermer » et « Annuler » font le même travail et
 *  portent un mot. Un lien focalisable sans texte serait une étape de plus pour
 *  tout le monde et un libellé vide pour un lecteur d'écran. */
function Voile() {
  return (
    <Link
      href={RETOUR}
      aria-hidden="true"
      tabIndex={-1}
      className="panneau-voile absolute inset-0 bg-[var(--voile-modale)]"
    />
  );
}

/** Panneau glissant par la droite : la fiche d'un partenaire et l'ajout.
 *
 *  L'état reste dans l'URL (`?ajouter=1`, `?modifier=<id>`) : le panneau est
 *  rendu par le serveur, le lien se partage, et l'écran marche sans script.
 *  L'animation est une keyframe, pas un composant client.
 *
 *  Sans JavaScript, la touche Échap ne ferme pas et le reste de la page reste
 *  atteignable au clavier derrière le voile : d'où `role="dialog"` seul, sans
 *  `aria-modal`, qui prétendrait masquer ce qui ne l'est pas. */
function Tiroir({ titre, id, children }: { titre: string; id: string; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <Voile />
      <div
        role="dialog"
        aria-labelledby={id}
        className="panneau-tiroir relative flex h-full w-full max-w-[560px] flex-col overflow-y-auto bg-white shadow-modale"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-s-4 border-b border-gris-200 bg-white px-s-6 py-s-4">
          <h2 id={id} className="text-titre-m font-display">
            {titre}
          </h2>
          <Link href={RETOUR} className={FERMER}>
            <X size={18} strokeWidth={2.5} aria-hidden="true" />
            Fermer
          </Link>
        </div>
        <div className="p-s-6">{children}</div>
      </div>
    </div>
  );
}

/** Confirmation de suppression : une modale centrée.
 *  Feuille par le bas sur téléphone, comme la modale de vote. */
function Modale({ titre, id, children }: { titre: string; id: string; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
      <Voile />
      <div
        role="dialog"
        aria-labelledby={id}
        className="panneau-modale relative max-h-full w-full max-w-[520px] overflow-y-auto rounded-t-bloc border-t-4 border-alerte bg-white p-s-6 pb-s-10 shadow-modale md:rounded-bloc md:border-4 md:pb-s-6"
      >
        <div className="flex items-start justify-between gap-s-4">
          <h2 id={id} className="text-titre-m font-display text-alerte-900">
            {titre}
          </h2>
          <Link href={RETOUR} className={FERMER}>
            <X size={18} strokeWidth={2.5} aria-hidden="true" />
            Fermer
          </Link>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Le message de refus, affiché **dans** le panneau ouvert.
 *
 *  Il ne peut pas rester au-dessus de la liste : le voile le cacherait, et la
 *  personne ne verrait que son formulaire revenir sans savoir pourquoi. */
function Refus({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-s-5 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
      {message}
    </p>
  );
}

/** Les partenaires : une liste unique, affichée partout sur le site.
 *
 *  Le tableau donne l'état de chaque partenaire. Ajouter, modifier et supprimer
 *  ouvrent un tiroir ou une modale — mais ce sont des **adresses**, pas des
 *  fenêtres JavaScript : l'écran reste utilisable sans script, le lien se
 *  partage, et un refus réaffiche le panneau sur le bon élément. */
export function PanneauPartenaires({
  liste,
  types,
  peutGerer,
  logoMaxOctets,
  typesImage,
  enAjout,
  enEdition,
  enSuppression,
  refus,
}: {
  liste: Partenaire[];
  types: { cle: TypePartenaire; libelle: string; detail: string }[];
  peutGerer: boolean;
  logoMaxOctets: number;
  typesImage: string[];
  enAjout: boolean;
  enEdition: Partenaire | null;
  enSuppression: Partenaire | null;
  refus: string | null;
}) {
  const libelle = (type: string) => types.find((t) => t.cle === type)?.libelle ?? type;
  const sansLogo = liste.filter((p) => !p.logoUrl).length;

  return (
    // Les panneaux sont **hors** de l'empilement de la liste : `space-y-*` pose
    // une marge haute sur chaque enfant sauf le premier, et une marge sur un
    // élément `fixed inset-0` le décale de 32 px — le haut de l'écran restait
    // à découvert sous le voile.
    <>
      {/* Panneaux d'abord dans le DOM : au clavier, on les atteint avant la
          liste qu'ils recouvrent. */}
      {peutGerer && enEdition && (
        <TiroirFiche
          partenaire={enEdition}
          types={types}
          typesImage={typesImage}
          logoMaxOctets={logoMaxOctets}
          refus={refus}
        />
      )}
      {peutGerer && enSuppression && <ModaleSuppression partenaire={enSuppression} refus={refus} />}
      {peutGerer && enAjout && <TiroirAjout types={types} refus={refus} />}

      {/* Empilement vertical simple, pas une grille : une piste de grille
          `auto` se dimensionne sur le min-content de son contenu, et un tableau
          large la ferait déborder à 360 px. */}
      <div className="mt-s-8 [&>section]:min-w-0">
        <section>
          <p className="text-petit text-gris-600">
            {liste.length} partenaire(s) dans la liste
            {sansLogo > 0 ? ` · ${sansLogo} sans logo` : ''}. Ils s’affichent dans l’ordre
            ci-dessous ; seuls les institutionnels apparaissent dans le pied de page.
          </p>

          {liste.length === 0 ? (
            <p className="mt-s-5 rounded-bloc border border-gris-200 bg-white p-s-6 text-gris-600">
              Aucun partenaire : l’accueil et le pied de page n’affichent donc aucun logo. Ajoutez
              le premier avec le bouton <strong>Nouveau partenaire</strong>, en haut de l’écran.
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
                            <Link href={`${RETOUR}?modifier=${p.id}`} className={LIEN_ACTION}>
                              <Pencil size={16} strokeWidth={2} aria-hidden="true" />
                              Modifier
                            </Link>
                            <Link
                              href={`${RETOUR}?supprimer=${p.id}`}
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
      </div>
    </>
  );
}

/** La fiche d'un partenaire : identité, ordre, rôle, site, puis son logo. */
function TiroirFiche({
  partenaire,
  types,
  typesImage,
  logoMaxOctets,
  refus,
}: {
  partenaire: Partenaire;
  types: { cle: TypePartenaire; libelle: string; detail: string }[];
  typesImage: string[];
  logoMaxOctets: number;
  refus: string | null;
}) {
  return (
    <Tiroir titre={`Modifier ${partenaire.nom}`} id="titre-fiche-partenaire">
      <Refus message={refus} />

      <form method="post" action="/admin/actions/partenaire">
        <input type="hidden" name="intention" value="modifier" />
        <input type="hidden" name="partenaireId" value={partenaire.id} />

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
              defaultValue={partenaire.nom}
              className={CHAMP}
            />
          </div>
          <div>
            <label htmlFor="fiche-type" className="block font-bold">
              Type
            </label>
            <select id="fiche-type" name="type" defaultValue={partenaire.type} className={CHAMP}>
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
              defaultValue={partenaire.roleAffiche ?? ''}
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
              defaultValue={partenaire.ordre}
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
              defaultValue={partenaire.siteUrl ?? ''}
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
              defaultValue={partenaire.description ?? ''}
              className="mt-s-2 w-full rounded-champ border-2 border-gris-200 bg-white p-s-3"
            />
          </div>
        </div>

        <button type="submit" className={`mt-s-5 ${BOUTON}`}>
          Enregistrer
        </button>
      </form>

      <div className="mt-s-8 border-t border-gris-200 pt-s-6">
        <p className="font-bold">Son logo</p>
        <div className="mt-s-3 flex flex-wrap items-center gap-s-4">
          <Vignette logoUrl={partenaire.logoUrl} nom={partenaire.nom} />

          <form
            method="post"
            action="/admin/actions/partenaire"
            encType="multipart/form-data"
            className="min-w-0 flex-1"
          >
            <input type="hidden" name="intention" value="logo" />
            <input type="hidden" name="partenaireId" value={partenaire.id} />
            <label htmlFor="logo" className="block font-bold">
              {partenaire.logoUrl ? 'Remplacer le logo' : 'Choisir un logo'}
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
              JPEG, PNG ou WebP, {logoMaxOctets / 1024 / 1024} Mo maximum. Pas de SVG : un fichier
              vectoriel peut porter du script, il passe par un développeur. Préférez un fond
              transparent ou blanc.
            </p>
            <button type="submit" className={`mt-s-4 ${BOUTON}`}>
              Envoyer
            </button>
          </form>
        </div>

        {partenaire.logoUrl && (
          <form method="post" action="/admin/actions/partenaire" className="mt-s-4">
            <input type="hidden" name="intention" value="logoRetirer" />
            <input type="hidden" name="partenaireId" value={partenaire.id} />
            <button type="submit" className="min-h-cible font-bold text-rose-600 underline">
              Retirer le logo
            </button>
            {!partenaire.logoTeleverse && (
              <span className="ml-s-3 text-petit text-gris-600">
                Ce logo vient de <code>public/</code> : le retirer vide la fiche, pas le dossier.
              </span>
            )}
          </form>
        )}
      </div>
    </Tiroir>
  );
}

/** La confirmation de suppression, en modale. */
function ModaleSuppression({
  partenaire,
  refus,
}: {
  partenaire: Partenaire;
  refus: string | null;
}) {
  return (
    <Modale titre={`Supprimer ${partenaire.nom} ?`} id="titre-suppression-partenaire">
      <div className="mt-s-3">
        <Refus message={refus} />
      </div>
      <p className="mesure text-alerte-900">
        La suppression retire ce partenaire du site entier, archives comprises. Elle est définitive.
      </p>

      <form method="post" action="/admin/actions/partenaire" className="mt-s-5">
        <input type="hidden" name="intention" value="supprimer" />
        <input type="hidden" name="partenaireId" value={partenaire.id} />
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
          <Link href={RETOUR} className="min-h-cible font-bold text-alerte-900 underline">
            Annuler
          </Link>
        </div>
      </form>
    </Modale>
  );
}

/** L'ajout d'un partenaire. Le logo vient ensuite, depuis sa fiche. */
function TiroirAjout({
  types,
  refus,
}: {
  types: { cle: TypePartenaire; libelle: string; detail: string }[];
  refus: string | null;
}) {
  return (
    <Tiroir titre="Nouveau partenaire" id="titre-nouveau-partenaire">
      <Refus message={refus} />
      <p className="text-petit text-gris-600">
        Le logo s’ajoute ensuite, depuis sa fiche. Un partenaire sans logo s’affiche par son nom :
        le site ne laisse jamais un trou.
      </p>

      <form method="post" action="/admin/actions/partenaire" className="mt-s-5">
        <input type="hidden" name="intention" value="creer" />
        <div className="grid gap-s-4 sm:grid-cols-2">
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
          <div className="sm:col-span-2">
            <label htmlFor="nouvelle-description" className="block font-bold">
              Description
            </label>
            <input id="nouvelle-description" name="description" type="text" className={CHAMP} />
          </div>
        </div>

        <ul className="mt-s-4 grid gap-s-1 text-petit text-gris-600">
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
    </Tiroir>
  );
}
