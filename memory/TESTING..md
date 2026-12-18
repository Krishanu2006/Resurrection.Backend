
## Phase 1 Verification (v1.0)
**Date:** 2026-12-18

### 1. Supabase Migration (`npx supabase db push --remote`)
- **Dry-run:** Passed (`20261218123225_init_phase1_schema.sql` queued).
- **Remote Push:** Applied cleanly (`Finished supabase db push` on `khzbsnqcyhuwnnfgunov`).

### 2. Remote Table Verification (`supabaseAdmin.from(table).select("*").limit(1)`)
- `profiles`: `Could not find the table 'public.profiles' in the schema cache` (expected — table dropped).
- `users`, `registeredteams`, `teammembers`, `teamrequest`: Tables exist on remote, currently returning `permission denied for table ...` because `GRANT` / RLS policies for `service_role` / `authenticated` have not yet been configured. (Also noted `SUPABASE_URL` in `src/.env` has `/rest/v1/` suffix.)

### 3. Express Server Smoke Test
- `GET /health` -> `200 { success: true, message: 'Resurrection Backend is running' }`
- `GET /auth/callback` -> `404` (expected — frontend serving removed).

## Phase 2 Remote E2E Verification (v2.0)
**Date:** 2026-12-18

Executed full end-to-end suite against remote Supabase (`khzbsnqcyhuwnnfgunov`) using temporary verified auth users (cleaned up after run):

### Users (`/api/users`)
- `POST /api/users` (leader & member): `201` (`utype = validated`)
- `GET /api/users/me`: `200`
- `PATCH /api/users/me` (`{ phone }` immutable check): `400`
- `PATCH /api/users/me` (`{ college }`): `200`
- `DELETE /api/users/me` (blocked when leading team with `members > 1`): `400`
- `DELETE /api/users/me` (cascade deletes solo team `members = 1`): `200`
- `DELETE /api/users/me` (member): `200`

### Teams (`/api/teams`)
- `POST /api/teams` (`hk`, `dd`): `201`
- `GET /api/teams/open?event=hk`: `200`
- `GET /api/teams/search?q=...`: `200`
- `GET /api/teams/my`: `200`
- `GET /api/teams/:teamId`: `200`
- `PATCH /api/teams/:teamId`: `200`
- `POST /api/teams/:teamId/members`: `201`
- `DELETE /api/teams/:teamId/members/:userId`: `200`
- `POST /api/teams/:teamId/register` (`hk` with 2 members -> `registered`): `200`
- `DELETE /api/teams/:teamId` (blocked when `members > 1`): `400`
- `DELETE /api/teams/:teamId` (succeeds when `members = 1`): `200`

### Requests (`/api/requests`)
- `POST /api/requests`: `201`
- `GET /api/requests/my`: `200`
- `GET /api/requests/team/:teamId`: `200`
- `POST /api/requests/:requestId/approve`: `200`
- `POST /api/requests/:requestId/reject`: `200`
- `DELETE /api/requests/:requestId`: `200`
