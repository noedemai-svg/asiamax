-- Bucket "media" pour les photos perso (public : simple à servir dans <img>,
-- pas de données sensibles dedans). L'upload/suppression reste réservé aux
-- deux voyageurs via RLS sur storage.objects.
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

create policy media_select on storage.objects for select
  using (bucket_id = 'media' and is_trip_member());

create policy media_insert on storage.objects for insert
  with check (bucket_id = 'media' and is_trip_member());

create policy media_delete on storage.objects for delete
  using (bucket_id = 'media' and is_trip_member());
