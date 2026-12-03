import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import { invaliderEdition } from '@/modules/admin/invalidation';
import { creerEdition } from '@/modules/admin/nouvelle-edition';

/** Étape 1 de l'assistant : la compétition est enregistrée tout de suite.
 *
 *  C'est ce qui rend « on peut quitter et reprendre » vrai sans effort : il n'y
 *  a pas d'état en session à retrouver, juste un brouillon en base. */
export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const f = await requete.formData();
  const champ = (nom: string) => String(f.get(nom) ?? '').trim();

  /** `datetime-local` n'envoie pas de fuseau. Le site vit à Abidjan (UTC+0),
   *  donc on lit la saisie comme une heure UTC : c'est exact ici, et ça évite
   *  qu'une ouverture réglée à 00 h 00 tombe la veille au soir. */
  const dateHeure = (valeur: string): Date | null => {
    if (!valeur) return null;
    const d = new Date(`${valeur}:00Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  const resultat = await creerEdition(
    {
      annee: Number(champ('annee')),
      libelle: champ('libelle'),
      description: champ('description') || null,
      lieuCeremonie: null,
      dateCeremonie: null,
      ouverture: dateHeure(champ('ouverture')),
      fermeture: dateHeure(champ('fermeture')),
      parts: { public: Number(champ('partPublic')), jury: Number(champ('partJury')) },
      reprendre: f.get('reprendre') === 'on',
    },
    session.utilisateurId,
  );

  if (!resultat.ok) {
    // La saisie revient avec le refus. Un formulaire qui se vide sur une
    // erreur de validation est la façon la plus sûre de faire détester un
    // back-office : la personne a tapé six champs, on lui en reprend cinq.
    const reprise = new URLSearchParams({ e: resultat.message });
    for (const nom of ['libelle', 'annee', 'ouverture', 'fermeture', 'partPublic', 'partJury', 'description']) {
      const valeur = champ(nom);
      if (valeur) reprise.set(nom, valeur);
    }
    if (f.get('reprendre') === 'on') reprise.set('reprendre', 'on');
    redirect(`/admin/competition/nouvelle?${reprise.toString()}`);
  }

  invaliderEdition();
  redirect(`/admin/competition/${resultat.annee}/finalistes?assistant=1`);
}
