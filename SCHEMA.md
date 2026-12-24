# Schema changes

## Version 2026-12-24 — Auth configuration

- No database schema, table, constraint, or RPC changes.
- Supabase Auth project setting **Confirm email** was disabled through the authenticated dashboard after explicit user approval. This is project configuration, not a DDL migration.
- The authentication redirect allow-list was extended with the two requested localhost URLs and the production reset-password URL after explicit user approval; existing entries were preserved.
- Existing user/account rows were not modified by the setting change. The supplied account remains a single Google identity; no duplicate registration was created.

## Version 2026-12-24 — Deep Space Debug team minimum

- Updated `public.registeredteams.check_team` so registered Deep Space Debug teams may contain 2, 3, or 4 members.
- Hack Box and Mayday Protocol member rules and the open-team capacity checks are unchanged.
- Applying the constraint does not update existing rows.
- Applied through the authenticated Supabase SQL Editor after explicit user approval. A follow-up `pg_get_constraintdef` query confirmed registered Deep Space Debug allows 2, 3, or 4 members while the other rules remain unchanged.
