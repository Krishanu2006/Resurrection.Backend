This file describes the required schema of the database on the supabase server.
The schema must be validated that it is running error free and optimized on a local setup before migrating it to the supabase db.

entity Users {
id PK serial,
name text not null,
phone text (check length == 10 and digits only) unique not null,
mail text (check valid email, use supabase auth for validation) unique not null,
college text not null,
utype text check in ('admin', 'validated', 'unvalidated') default 'unvalidated' not null
}

entity RegisteredTeams {
id PK serial,
name text unique not null,
leader_id int FK references Users.id not null,
event text check in ('dd', 'hk') not null,
status text check in ('open', 'registered') default 'open' not null,
members int default 1 not null,
invite_code text unique not null,
unique (id, event),
constraint check_team check (
CASE
when status = 'registered' then
case
when event = 'dd' then members = 3 or members = 4
when event = 'hk' then members = 2 or members = 3
else true
end
when status = 'open' then
case
when event = 'dd' then members < 5
when event = 'hk' then members < 4
else true
end
else true
end
)
}

entity TeamMembers {
user_id int FK references Users.id not null,
team_id int not null,
event text check in ('dd', 'hk') not null,
role text check in ('leader', 'member') default 'member' not null,
PK (user_id, team_id),
unique (user_id, event),
FK (team_id, event) references RegisteredTeams(id, event)
}

entity TeamRequest {
id PK serial,
tid int FK references RegisteredTeams.id not null,
req_from int FK references Users.id not null,
status text check in ('approved', 'pending', 'rejected') default 'pending' not null,
unique (tid, req_from)
}

This is the current startung schema.ANY FURTHER CHANGES TO SCHEMA NEED TO BE DOCUMENTED BELOW :


---
### Schema Version History
- **v1.0 (Phase 1 — 2026-12-18):**
  - Dropped legacy `public.profiles` table.
  - Created `public.users`, `public.registeredteams`, `public.teammembers`, and `public.teamrequest` in `supabase/migrations/20261218123225_init_phase1_schema.sql`.
  - Added `auth_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE` to `public.users` to link Supabase Auth accounts with `users` rows.
  - Added indexes: `idx_registeredteams_event_status`, `idx_teammembers_team_id`, `idx_teamrequest_tid_status`, `idx_teamrequest_req_from`.
- **v2.0 (Phase 2 — 2026-12-18):**
  - Added `service_role` table and sequence grants in `supabase/migrations/20261218123751_phase2_grants_and_rpcs.sql`.
  - Added transactional PostgreSQL RPCs: `rpc_create_team`, `rpc_join_team_from_request`, `rpc_add_team_member`, `rpc_remove_team_member`, `rpc_delete_team`, and `rpc_delete_user` (restricted to `service_role`).
- **v3.0 (Phase 5 — 2026-12-20):**
  - Added required unique `invite_code TEXT` to `public.registeredteams`; existing teams receive generated codes during migration.
  - Updated `rpc_create_team` to generate a 32-character uppercase UUID-based invite code atomically with team creation.
  - Added `rpc_join_team_by_code` to validate and join an open team in one transaction, maintaining team counts and event membership constraints.
  - Migration: `supabase/migrations/20261220100000_team_invite_codes.sql`.

- **v4.0 (Phase 13 - 2026-12-24, pending validation):**
  - Expand `registeredteams.event` and `teammembers.event` to accept `mp` for Mayday Protocol.
  - Enforce exactly one member for an `mp` entry in both `open` and `registered` states.
  - Add `rpc_register_mayday(INT)`, which locks the user row and atomically creates or returns that user's individual registered entry.
  - Migration: `supabase/migrations/20261224120000_mayday_individual_registration.sql`.
  - This migration has not been applied to the remote Supabase database.
