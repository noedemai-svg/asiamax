-- Déjà exécutée à la main dans le SQL Editor (permission denied for table
-- person depuis la Edge Function `share`, qui utilise service_role) ;
-- gardée ici pour que le dépôt reste la source de vérité du schéma.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;

alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant all on functions to service_role;
