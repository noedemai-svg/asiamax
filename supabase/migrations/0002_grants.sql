-- Les policies RLS ne suffisent pas : sans GRANT, Postgres refuse l'accès
-- avant même de regarder les policies ("permission denied for table ...").
-- Nécessaire pour que anon/authenticated puissent toucher les tables du socle,
-- et pour que les tables créées par les prochaines migrations en héritent aussi.

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated;
