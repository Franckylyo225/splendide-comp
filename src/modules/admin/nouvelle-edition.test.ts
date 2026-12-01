import { describe, expect, it } from 'vitest';
import { remplacerAnnee } from './nouvelle-edition';

/** Quand une édition reprend les textes de la précédente, l'année doit suivre :
 *  « Inscriptions 2026 ouvertes » sur le site de 2027 est le genre de détail
 *  qui décrédibilise tout le reste. */
describe('remplacerAnnee', () => {
  it('remplace l’année dans un texte', () => {
    expect(remplacerAnnee('Inscriptions 2026 ouvertes', 2026, 2027)).toBe(
      'Inscriptions 2027 ouvertes',
    );
  });

  it('descend dans les objets imbriqués', () => {
    const blocs = {
      surtitre: 'Palmarès 2026',
      questions: [{ q: 'Les votes de 2026 ?', r: 'Clos depuis 2026.' }],
    };
    expect(remplacerAnnee(blocs, 2026, 2027)).toEqual({
      surtitre: 'Palmarès 2027',
      questions: [{ q: 'Les votes de 2027 ?', r: 'Clos depuis 2027.' }],
    });
  });

  it('ne touche à rien sans année précédente, ou quand c’est la même', () => {
    expect(remplacerAnnee('Palmarès 2026', undefined, 2027)).toBe('Palmarès 2026');
    expect(remplacerAnnee('Palmarès 2026', 2026, 2026)).toBe('Palmarès 2026');
  });

  it('laisse passer les valeurs vides', () => {
    expect(remplacerAnnee(null, 2026, 2027)).toBeNull();
    expect(remplacerAnnee(undefined, 2026, 2027)).toBeUndefined();
  });

  it('ne modifie pas l’objet d’origine', () => {
    const blocs = { surtitre: 'Palmarès 2026' };
    remplacerAnnee(blocs, 2026, 2027);
    expect(blocs.surtitre).toBe('Palmarès 2026');
  });
});
