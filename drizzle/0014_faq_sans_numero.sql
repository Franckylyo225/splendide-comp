-- La FAQ publiée décrivait encore le vote d'avant la refonte.
--
-- Deux réponses étaient devenues fausses sans que rien ne le signale, parce
-- que ce texte vit en base (`contenus`, type `faq`) et non dans le code :
--
--   « Pourquoi on me demande mon numéro ? / On t'envoie un code sur WhatsApp »
--     — plus aucun numéro n'est demandé depuis la migration 0009. La réponse
--       inquiétait sur une collecte qui n'existe plus.
--
--   « Une fois par catégorie et par jour »
--     — l'unicité ne regarde plus la catégorie depuis la migration 0013.
--
-- On remplace ces deux questions-là, sans toucher aux autres ni à l'ordre :
-- une édition dont l'équipe a réécrit sa FAQ garde son travail.
--
-- Les éditions dont les résultats sont proclamés sont laissées telles quelles :
-- leur contenu est archivé, et le vote n'y est plus possible.

update contenus c
set blocs = jsonb_set(
      c.blocs,
      '{questions}',
      (
        select jsonb_agg(
          case
            when q ->> 'q' like 'Pourquoi on me demande mon num%'
              then jsonb_build_object(
                'q', 'Est-ce que je dois m’inscrire ou donner mon numéro ?',
                'r', 'Non. Le vote se fait en un clic, sans inscription et sans numéro de téléphone. Ton appareil est reconnu par un identifiant déposé sur ton navigateur, qui ne contient aucune donnée personnelle.')
            when q ->> 'q' like 'Combien de fois je peux voter%'
              then jsonb_build_object(
                'q', q ->> 'q',
                'r', 'Une fois par jour, toutes catégories confondues : une seule finaliste reçoit ta voix du jour. Reviens demain pour voter de nouveau, jusqu’à la clôture.')
            else q
          end
          order by n
        )
        from jsonb_array_elements(c.blocs -> 'questions') with ordinality as t(q, n)
      )
    ),
    maj_le = now()
from editions e
where e.id = c.edition_id
  and c.type = 'faq'
  and e.resultats_publies_le is null
  and c.blocs ? 'questions';
