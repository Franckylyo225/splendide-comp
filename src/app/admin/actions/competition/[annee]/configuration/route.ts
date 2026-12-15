import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import { competitionParAnnee } from '@/modules/admin/competitions';
import { modifierConfiguration } from '@/modules/admin/configuration';
import { invaliderEdition } from '@/modules/admin/invalidation';

/** Enregistrer les réglages d'une compétition : nom, fenêtre de vote,
 *  plafond par IP, description, lieu de la cérémonie.
 *
 *  Le statut se **déduit des dates** : déplacer l'ouverture ou la fermeture
 *  change donc l'état du site dans la seconde, sans autre bouton à presser.
 *  C'est la même vérité que celle que lit le déclencheur `votes_fenetre` en
 *  base — il n'y a pas deux endroits qui pourraient se contredire. */
export async function POST(requete: Request, { params }: { params: Promise<{ annee: string }> }) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { annee } = await params;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) redirect('/admin');

  const retour = `/admin/competition/${competition.annee}/configuration`;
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

  const resultat = await modifierConfiguration(
    competition,
    {
      libelle: champ('libelle'),
      ouverture: dateHeure(champ('ouverture')),
      fermeture: dateHeure(champ('fermeture')),
      plafondVotesParIpJour: Number(champ('plafond')),
      description: champ('description') || null,
      lieuCeremonie: champ('lieuCeremonie') || null,
    },
    session.utilisateurId,
  );

  if (!resultat.ok) {
    // Le refus renvoie la saisie : la personne a tapé six champs, on ne lui
    // en reprend pas cinq.
    const reprise = new URLSearchParams({ e: resultat.message });
    for (const nom of ['libelle', 'ouverture', 'fermeture', 'plafond', 'description', 'lieuCeremonie']) {
      const valeur = champ(nom);
      if (valeur) reprise.set(nom, valeur);
    }
    redirect(`${retour}?${reprise.toString()}`);
  }

  invaliderEdition();
  redirect(`${retour}?ok=${encodeURIComponent('Réglages enregistrés.')}`);
}
