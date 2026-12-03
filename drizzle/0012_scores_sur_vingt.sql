-- Les scores des résultats passent de « entre 0 et 1 » à « sur 20 ».
--
-- `numeric(6,5)` admet au maximum 9,99999 : c'était taillé pour des
-- composantes normalisées entre 0 et 1, comme les calculait l'ancienne
-- méthode. Le nouveau classement rend des points sur 20 — la première du vote
-- public obtient exactement 20 × la part publique — et toute proclamation
-- échouait donc sur un dépassement de capacité, au moment précisément où il ne
-- faut pas qu'elle échoue.
--
-- `numeric(8,5)` laisse 999,99999 : large pour un score sur 20, et le reste
-- même si les parts étaient un jour exprimées autrement.
--
-- Aucune donnée à reprendre : les quatre lignes de 2025 n'ont pas de score
-- (leur palmarès a été saisi tel qu'il a été proclamé, sans détail de calcul).
ALTER TABLE resultats
  ALTER COLUMN score_public TYPE numeric(8,5),
  ALTER COLUMN score_jury   TYPE numeric(8,5),
  ALTER COLUMN score_ca     TYPE numeric(8,5),
  ALTER COLUMN score_final  TYPE numeric(8,5);
