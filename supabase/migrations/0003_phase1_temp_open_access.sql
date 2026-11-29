-- shortcut: zone/place lisibles et modifiables sans connexion (pas de login avant la phase 2).
-- À refermer phase 2 : remplacer ces policies par is_trip_member() une fois le lien magique en place.

drop policy if exists zone_trip_members on zone;
drop policy if exists place_trip_members on place;

create policy zone_open_phase1 on zone for select using (true);
create policy zone_insert_phase1 on zone for insert with check (true);
create policy zone_update_phase1 on zone for update using (true) with check (true);

create policy place_open_phase1 on place for select using (true);
create policy place_insert_phase1 on place for insert with check (true);
create policy place_update_phase1 on place for update using (true) with check (true);
