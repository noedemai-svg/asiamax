-- Phase 3 : clé de partage par personne (utilisée par la Edge Function
-- `share`) et trace de qui d'autre a partagé le même réel.
alter table person add column share_token text unique default gen_random_uuid()::text;
alter table source add column also_shared_by uuid[] not null default '{}';
