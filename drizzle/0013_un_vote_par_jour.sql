-- Une voix par appareil et par jour, toutes catégories confondues.
--
-- Jusqu'ici l'unicité portait aussi sur la catégorie : un appareil pouvait
-- voter une fois chez les Autodidactes et une fois chez les Diplômées le même
-- jour, soit deux voix quotidiennes. Gouli & Co tranche pour une seule : un
-- appareil, une voix, un jour.
--
-- La catégorie reste sur le vote (`votes.categorie_id`) : le classement se
-- fait toujours par catégorie, et c'est elle qui dit laquelle. Seule
-- l'unicité cesse de la prendre en compte.
--
-- Aucune reprise de données n'est nécessaire tant qu'aucun appareil n'a déjà
-- deux voix le même jour. Le garde-fou ci-dessous le vérifie plutôt que de
-- laisser la création de l'index échouer sur un message illisible.

do $$
declare en_trop integer;
begin
  select count(*) into en_trop
  from (
    select edition_id, appareil, jour_vote
    from votes
    where etat = 'valide' and appareil is not null
    group by 1, 2, 3
    having count(*) > 1
  ) x;

  if en_trop > 0 then
    raise exception
      'Un vote par jour : % appareil(s) ont déjà plusieurs voix valides le même jour. Décidez laquelle garder et invalidez les autres (avec motif) avant de rejouer cette migration.',
      en_trop;
  end if;
end $$;

drop index if exists votes_unicite;

create unique index votes_unicite
  on votes (edition_id, appareil, jour_vote)
  where etat = 'valide' and appareil is not null;

comment on index votes_unicite is
  'Une voix par appareil et par jour, toutes catégories confondues. Partiel : une voix invalidée libère la place, et un vote sans appareil (import, reprise) n''est pas concerné.';
