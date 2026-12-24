# Schema changes

## Version 2026-12-24 — Auth configuration

- No database schema, table, constraint, or RPC changes.
- Supabase Auth project setting **Confirm email** was disabled through the authenticated dashboard after explicit user approval. This is project configuration, not a DDL migration.
- The authentication redirect allow-list was extended with the two requested localhost URLs and the production reset-password URL after explicit user approval; existing entries were preserved.
- Existing user/account rows were not modified by the setting change. The supplied account remains a single Google identity; no duplicate registration was created.

## Version 2026-12-24 — Deep Space Debug team minimum

- Updated `public.registeredteams.check_team` so registered and open Deep Space Debug teams may contain 2–4 members.
- Hack Box and Mayday Protocol rules were unchanged by this migration.
- Applied through the authenticated Supabase SQL Editor after explicit user approval. A follow-up `pg_get_constraintdef` query confirmed registered Deep Space Debug allows 2, 3, or 4 members while the other rules remain unchanged.

## Version 2026-12-24 — Hack Box team size

- Migration `20261224171100_allow_solo_hack_box_teams.sql` allows Hack Box teams of 1 or 2 members, both while open and after registration.
- Updated the join-by-code, direct-add, and join-request RPCs to reject adding a third Hack Box member.
- Mayday Protocol remains individual registration at one participant; Deep Space Debug remains 2–4 members.
- Applied through the authenticated Supabase SQL Editor. The live constraint and all three RPC capacity guards were verified; no registration rows were edited.

## Version 2026-12-24 — Participant and competition registration IDs

- `public.users.participant_id` is a unique account-level ID using the first four letters of the participant name, `RES2K27`, and a sequence.
- `public.registeredteams.registration_id` stores the unique competition/team registration code: `DSDRES2K27`, `HABRES2K27`, or `MDPRES2K27` plus a per-competition sequence.
- `public.teammembers.participant_event_id` stores a unique participant ID per event membership, using that event's matching prefix. It is generated for team creation/joining and Mayday individual registration.
- Database triggers allocate IDs atomically from PostgreSQL sequences; deleting a registration does not recycle its IDs.
- The protected admin roster displays account IDs, participant/event IDs, and team registration IDs. User data and participant team membership are separate identifiers.
- Applied through the authenticated Supabase SQL Editor. Verification returned all three ID columns and all three triggers, with zero invalid account IDs and zero missing team/event IDs.
