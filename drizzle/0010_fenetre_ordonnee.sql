-- Rétablit un garde-fou perdu avec `regles_de_vote`.
--
-- Cette table portait `regles_fenetre_ordonnee`, qui refusait une fermeture
-- antérieure à l'ouverture. En remontant la fenêtre sur `editions`, la
-- migration 0009 a laissé la contrainte derrière elle.
--
-- Ce n'est pas un détail : maintenant que le statut se **déduit** des dates,
-- une fenêtre inversée donnerait une édition définitivement « Votes fermés »,
-- sans que rien ne signale la saisie fautive. La base doit refuser, comme avant.
ALTER TABLE editions
  ADD CONSTRAINT editions_fenetre_ordonnee
    CHECK (ouverture_votes IS NULL
           OR fermeture_votes IS NULL
           OR ouverture_votes < fermeture_votes);
