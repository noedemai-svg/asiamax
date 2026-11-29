-- shortcut: suppression manuelle d'un lieu autorisée sans connexion (phase 1,
-- pas de login avant la phase 2). Le GRANT delete existe déjà (0002), il
-- manquait la policy RLS.

create policy place_delete_phase1 on place for delete using (true);
