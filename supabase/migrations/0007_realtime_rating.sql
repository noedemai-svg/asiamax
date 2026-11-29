-- Realtime n'écoute que les tables explicitement ajoutées à cette publication.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rating'
  ) then
    alter publication supabase_realtime add table rating;
  end if;
end $$;
