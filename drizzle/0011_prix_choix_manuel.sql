-- Le prix à « choix manuel » doit savoir qui a été choisi.
--
-- Les trois modes d'attribution que la migration 0009 a laissés sont :
-- `score_global` (la 1re de la catégorie au classement final),
-- `vote_public_seul` (celle qui a le plus de voix), et
-- `decision_organisateur` (un choix à la main). Les deux premiers se
-- **calculent** ; le troisième ne se déduit de rien, il faut donc le stocker.
--
-- `on delete set null` : retirer une finaliste ne doit pas faire disparaître le
-- prix. L'écran redemande alors qui le reçoit, ce qui est exactement ce qu'il
-- faut qu'il se passe.
ALTER TABLE prix
  ADD COLUMN laureate_choisie_id uuid
    REFERENCES participations(id) ON DELETE SET NULL;

-- Un choix n'a de sens que pour le mode qui l'attend.
ALTER TABLE prix
  ADD CONSTRAINT prix_choix_manuel_seulement
    CHECK (laureate_choisie_id IS NULL OR mode_attribution = 'decision_organisateur');
