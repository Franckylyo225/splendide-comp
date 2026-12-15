import { describe, expect, it } from 'vitest';
import { obstacleSuppression, validerConfiguration, validerFenetre } from './configuration';

const JANVIER = new Date('2027-01-20T09:00:00Z');
const FEVRIER = new Date('2027-02-03T20:00:00Z');

/** La fenêtre de vote est la seule vérité sur le statut d'une édition : une
 *  fenêtre à l'envers, et la compétition serait « votes fermés » à jamais,
 *  sans que rien ne le signale. La base la refuse (`editions_fenetre_ordonnee`)
 *  mais en SQL et en anglais : cette règle-ci est la même, en français, et
 *  l'assistant de création s'en sert aussi. */
describe('validerFenetre', () => {
  it('accepte une fenêtre dans l’ordre', () => {
    expect(validerFenetre(JANVIER, FEVRIER)).toBeNull();
  });

  it('accepte deux dates vides : l’édition repasse en brouillon', () => {
    expect(validerFenetre(null, null)).toBeNull();
  });

  it('accepte une ouverture seule : les votes resteront ouverts', () => {
    expect(validerFenetre(JANVIER, null)).toBeNull();
  });

  it('refuse une fermeture avant l’ouverture', () => {
    expect(validerFenetre(FEVRIER, JANVIER)).toMatch(/postérieure/);
  });

  it('refuse deux dates identiques : la fenêtre serait vide', () => {
    expect(validerFenetre(JANVIER, JANVIER)).toMatch(/postérieure/);
  });

  it('refuse une fermeture sans ouverture', () => {
    expect(validerFenetre(null, FEVRIER)).toMatch(/renseignez les deux dates/);
  });
});

describe('validerConfiguration', () => {
  const base = {
    libelle: 'Splendide Compétition 2027',
    ouverture: JANVIER,
    fermeture: FEVRIER,
    plafondVotesParIpJour: 40,
    description: null,
    lieuCeremonie: null,
  };

  it('accepte une configuration complète', () => {
    expect(validerConfiguration(base)).toBeNull();
  });

  it('refuse un nom vide', () => {
    expect(validerConfiguration({ ...base, libelle: '   ' })).toMatch(/obligatoire/);
  });

  it('refuse un plafond hors bornes ou non entier', () => {
    expect(validerConfiguration({ ...base, plafondVotesParIpJour: 0 })).toMatch(/plafond/);
    expect(validerConfiguration({ ...base, plafondVotesParIpJour: 10_001 })).toMatch(/plafond/);
    expect(validerConfiguration({ ...base, plafondVotesParIpJour: 2.5 })).toMatch(/plafond/);
    // Un champ vidé arrive en `Number('')` : zéro n'est pas un plafond.
    expect(validerConfiguration({ ...base, plafondVotesParIpJour: Number('') })).toMatch(/plafond/);
  });

  it('refuse aussi une fenêtre à l’envers', () => {
    expect(
      validerConfiguration({ ...base, ouverture: FEVRIER, fermeture: JANVIER }),
    ).toMatch(/postérieure/);
  });
});

/** On n'efface que ce qui n'a jamais existé publiquement. La base pose le
 *  dernier verrou — `votes.edition_id` est en RESTRICT — mais un écran qui
 *  propose un bouton que la base refusera est un écran qui ment. */
describe('obstacleSuppression', () => {
  const brouillon = { estPubliee: false, resultatsPubliesLe: null };

  it('laisse passer un brouillon sans voix', () => {
    expect(obstacleSuppression(brouillon, 0)).toBeNull();
  });

  it('refuse une compétition en ligne', () => {
    expect(obstacleSuppression({ ...brouillon, estPubliee: true }, 0)).toMatch(/Retirez-la du site/);
  });

  it('refuse une compétition proclamée, même retirée du site', () => {
    expect(
      obstacleSuppression({ estPubliee: false, resultatsPubliesLe: new Date() }, 0),
    ).toMatch(/palmarès/);
  });

  it('refuse dès qu’une voix existe', () => {
    expect(obstacleSuppression(brouillon, 1)).toMatch(/1 voix/);
  });
});
