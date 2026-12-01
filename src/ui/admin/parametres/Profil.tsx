import { dateHeure } from '@/lib/format/date';
import type { Compte } from '@/modules/admin/comptes';
import { Avatar } from '@/ui/admin/Avatar';

const CHAMP = 'mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-3';
const BOUTON =
  'min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white';

/** Mon profil : qui je suis dans le back-office.
 *
 *  Le mot de passe et le second facteur ne sont pas ici mais dans l'onglet
 *  Sécurité : ce sont des protections d'accès, pas une identité, et les
 *  regrouper avec l'état de la sécurité évite de chercher à deux endroits. */
export function PanneauProfil({
  compte,
  roleLibelle,
  photoMaxOctets,
  typesPhoto,
}: {
  compte: Compte;
  roleLibelle: string;
  photoMaxOctets: number;
  typesPhoto: string[];
}) {
  return (
    <div className="mt-s-8 grid gap-s-6 lg:grid-cols-2 [&>section]:min-w-0">
      {/* Identité */}
      <section className="rounded-bloc border border-gris-200 bg-white p-s-6">
        <h2 className="font-display text-titre-m">Mon identité</h2>
        <dl className="mt-s-4 flex flex-wrap gap-x-s-8 gap-y-s-3 text-petit">
          <div>
            <dt className="text-gris-600">Rôle</dt>
            <dd className="font-bold">{roleLibelle}</dd>
          </div>
          <div>
            <dt className="text-gris-600">Dernière connexion</dt>
            <dd className="font-bold">
              {compte.derniereConnexionLe ? dateHeure(compte.derniereConnexionLe) : 'première'}
            </dd>
          </div>
        </dl>
        <p className="mt-s-3 text-petit text-gris-600">
          Le rôle ne se change pas soi-même : il est posé par un autre super-admin, depuis
          l’onglet Utilisateurs.
        </p>

        <form method="post" action="/admin/actions/profil" className="mt-s-5">
          <input type="hidden" name="intention" value="identite" />
          <div className="grid gap-s-4 sm:grid-cols-2">
            <div>
              <label htmlFor="nom" className="block font-bold">
                Nom affiché
              </label>
              <input
                id="nom"
                name="nom"
                type="text"
                required
                defaultValue={compte.nom}
                autoComplete="name"
                className={CHAMP}
              />
            </div>
            <div>
              <label htmlFor="email" className="block font-bold">
                Adresse e-mail
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                defaultValue={compte.email}
                autoComplete="email"
                className={CHAMP}
              />
            </div>
          </div>
          <p className="mt-s-3 text-petit text-gris-600">
            C’est l’adresse avec laquelle vous vous connectez : si vous la changez, utilisez la
            nouvelle dès la prochaine connexion.
          </p>
          <button type="submit" className={`mt-s-5 ${BOUTON}`}>
            Enregistrer
          </button>
        </form>
      </section>

      {/* Photo */}
      <section className="rounded-bloc border border-gris-200 bg-white p-s-6">
        <h2 className="font-display text-titre-m">Ma photo</h2>
        <p className="mt-s-2 text-petit text-gris-600">
          Elle n’apparaît que dans le back-office, pour reconnaître qui a fait quoi. Le site
          public ne l’affiche jamais.
        </p>

        <div className="mt-s-5 flex flex-wrap items-center gap-s-5">
          <Avatar photoUrl={compte.photoUrl} nom={compte.nom} taille={96} />

          <form
            method="post"
            action="/admin/actions/profil"
            encType="multipart/form-data"
            className="min-w-0 flex-1"
          >
            <input type="hidden" name="intention" value="photo" />
            <label htmlFor="photo" className="block font-bold">
              {compte.photoUrl ? 'Remplacer la photo' : 'Choisir une photo'}
            </label>
            <input
              id="photo"
              name="photo"
              type="file"
              accept={typesPhoto.join(',')}
              required
              className="mt-s-2 block w-full cursor-pointer rounded-champ border-2 border-gris-200 p-s-3 file:mr-s-3 file:min-h-cible file:cursor-pointer file:rounded-pilule file:border-0 file:bg-noir file:px-s-4 file:font-bold file:text-white"
            />
            <p className="mt-s-2 text-petit text-gris-600">
              JPEG, PNG ou WebP, {photoMaxOctets / 1024 / 1024} Mo maximum. L’image est reconnue à
              son contenu, pas à son nom de fichier.
            </p>
            <button type="submit" className={`mt-s-4 ${BOUTON}`}>
              Envoyer
            </button>
          </form>
        </div>

        {compte.photoUrl && (
          <form method="post" action="/admin/actions/profil" className="mt-s-4">
            <input type="hidden" name="intention" value="photoRetirer" />
            <button type="submit" className="min-h-cible font-bold text-rose-600 underline">
              Retirer ma photo
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
