import { redirect } from 'next/navigation';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { invaliderEdition } from '@/modules/admin/invalidation';
import { creerEdition, type EntreeNouvelleEdition } from '@/modules/admin/nouvelle-edition';

/** Création d'une édition. Elle naît brouillon : rien n'apparaît sur le site
 *  public avant la mise en ligne, qui est une action séparée et explicite. */
export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'configurerEdition')) redirect('/admin/competition/editions?e=droit');

  const f = await requete.formData();
  const texte = (nom: string) => String(f.get(nom) ?? '').trim();
  const horodatage = (nom: string) => {
    const valeur = texte(nom);
    return valeur ? new Date(valeur) : null;
  };

  const annee = Number(texte('annee'));
  const entree: EntreeNouvelleEdition = {
    annee,
    libelle: texte('libelle') || `Édition ${annee}`,
    regionHonneur: texte('regionHonneur') || null,
    lieuCeremonie: texte('lieuCeremonie') || null,
    dateCeremonie: texte('dateCeremonie') || null,
    nbFinalistesParCategorie: Number(f.get('nbFinalistes') ?? 10),
    poids: {
      jury: Number(f.get('poidsJury') ?? 0),
      public: Number(f.get('poidsPublic') ?? 0),
      ca: Number(f.get('poidsCa') ?? 0),
    },
    ouverture: horodatage('ouverture'),
    fermeture: horodatage('fermeture'),
    affichageCompteurs: (texte('affichageCompteurs') || 'masques') as
      | 'masques'
      | 'visibles'
      | 'masques_derniere_journee',
    exigeOtp: f.get('exigeOtp') === 'on',
    reprises: {
      categories: f.get('repriseCategories') === 'on',
      etapes: f.get('repriseEtapes') === 'on',
      prix: f.get('reprisePrix') === 'on',
      criteres: f.get('repriseCriteres') === 'on',
      textes: f.get('repriseTextes') === 'on',
    },
  };

  const resultat = await creerEdition(entree, session.utilisateurId);
  if (!resultat.ok) {
    redirect(`/admin/competition/editions/nouvelle?e=${encodeURIComponent(resultat.message)}`);
  }

  invaliderEdition();
  redirect(`/admin/competition/editions?edition=${resultat.editionId}&ok=creee`);
}
