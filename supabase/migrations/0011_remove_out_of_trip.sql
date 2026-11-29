-- "Hors voyage" n'a plus de sens : n'importe quel pays crée déjà sa propre
-- zone (migration 0010). Il ne restait que le cas d'une position non
-- détectable (réseau coupé, pleine mer) : la zone de secours est renommée
-- et n'est plus masquée par défaut.
update zone set name_en = 'Unknown' where name_en = 'Out of trip';
update place set out_of_trip = false where out_of_trip = true;
