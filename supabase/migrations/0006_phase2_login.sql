insert into person (name, role, email) values
  ('Noé', 'voter', 'noe.demai@edu.escp.eu'),
  ('Hugo', 'voter', 'hugo.meyrand@edu.escp.eu');

-- referme l'accès ouvert de la phase 1 : le lien/code de connexion existe maintenant.
drop policy if exists zone_open_phase1 on zone;
drop policy if exists zone_insert_phase1 on zone;
drop policy if exists zone_update_phase1 on zone;
drop policy if exists place_open_phase1 on place;
drop policy if exists place_insert_phase1 on place;
drop policy if exists place_update_phase1 on place;
drop policy if exists place_delete_phase1 on place;

create policy zone_trip_members on zone for all using (is_trip_member()) with check (is_trip_member());
create policy place_trip_members on place for all using (is_trip_member()) with check (is_trip_member());
