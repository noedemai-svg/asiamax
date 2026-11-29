-- Permet à l'app de créer une zone "pays" pour n'importe quel pays détecté
-- (pas seulement les 5 du voyage), pour pouvoir la réutiliser sur d'autres
-- voyages. country_code identifie le pays de façon stable (nom jamais fiable
-- en comparaison, cf. le bug "Noé" plus tôt).
alter table zone add column country_code text unique;

update zone set country_code = 'CN' where name_en = 'China';
update zone set country_code = 'HK' where name_en = 'Hong Kong';
update zone set country_code = 'MO' where name_en = 'Macao';
update zone set country_code = 'KR' where name_en = 'South Korea';
update zone set country_code = 'TH' where name_en = 'Thailand';
