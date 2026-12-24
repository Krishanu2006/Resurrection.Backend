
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

## Phase 3 Frontend Integration Verification (v3.0)
**Date:** 2026-12-20

### Local Checks
- Frontend `npm run build` (TypeScript build and Vite production build): passed.
- Backend `GET /health`: `200 { "success": true, "message": "Resurrection Backend is running" }`.
- Frontend `GET /`: `200` (`text/html`).
- Frontend proxy `GET /api/health`: `200` with the backend health response.
- Participant Portal opened in the browser; sign-in and account-creation forms rendered. The open-team listing request completed without an API error.

### Remote Supabase Scope
- No Supabase migration, schema change, or deployment was performed.
- Authentication and mutation routes were not exercised against live Supabase because registration, profile creation, team creation, and join requests create persistent user data. Perform remote end-to-end checks with designated test accounts before deploying those flows.

## Phase 4 OAuth Verification (v4.0)
**Date:** 2026-12-20

### Local Checks
- Frontend `npm run build` (TypeScript and Vite production build): passed.
- `POST /api/auth/oauth/url` with `google`: successful HTTPS authorization URL; redirect target `http://localhost:3000/auth/callback`.
- `POST /api/auth/oauth/url` with `github`: successful HTTPS authorization URL; redirect target `http://localhost:3000/auth/callback`.
- Participant Portal browser check: Google and GitHub buttons rendered.
- No migration or database writes were performed.

### External OAuth Scope
- Provider consent, callback tokens, and `/api/auth/oauth/session` were not exercised with a real provider account. Complete an end-to-end test after provider credentials and the frontend redirect URL are configured in Supabase Auth.

## Phase 5 Team Dashboard and Invite Codes (v5.0)
**Date:** 2026-12-20

### Local Checks
- Frontend `npm run build` (TypeScript and Vite production build): passed.
- Backend `node --test src/modules/teams/teams.validation.test.js`: passed (2 tests covering normalized input and invalid code length/characters).
- Backend `node --check` for modified team validation, service, controller, and routes: passed.
- `GET /health`: `200`.
- `POST /api/teams/join` without an access token: `401 Authentication required`.

### Database and Remote Endpoint Scope
- `npx supabase db lint --local --schema public` could not connect because the local Postgres service at `127.0.0.1:54322` is not running. Docker is installed but its daemon is unavailable, so the migration could not be linted against a local database.
- The migration was not pushed by the CLI; it was applied later through the authenticated Supabase SQL Editor after user approval. Authenticated HTTP create/join E2E tests remain pending.

## Phase 6 Login Redirect and Live Database Diagnosis (v6.0)
**Date:** 2026-12-20

### Local Checks
- Frontend `npm run build` after adding the dedicated `/dashboard` route and login redirect: passed.
- Backend invite-code validation tests and modified-route syntax checks: passed.
- The running API log confirmed `GET /api/teams/my` fails with PostgreSQL `42703`: `column registeredteams_1.invite_code does not exist`.
- `POST /api/teams/join` without a token remains protected (`401`).

### Remote Migration Preview and Endpoint Scope
- `npx supabase db push --project-ref khzbsnqcyhuwnnfgunov --dry-run` was blocked because the Supabase CLI has no authenticated access token.
- The reported team-create `409` with key `(user_id, event)` means that account already belongs to a team for that event; it is not a team-name collision.
- Authenticated HTTP `POST /api/teams` and `POST /api/teams/join` verification still requires a signed-in student session.
- The user applied the approved migration in the Supabase SQL Editor. A read-only schema probe confirms `registeredteams.invite_code` exists and is populated for existing teams.
- The user then reported `Key (user_id, event)=(4, hk) already exists` for team creation. This confirms that account already has an HK membership; the API now maps that conflict to a readable `409`, and the dashboard blocks duplicate event team creation. Build and validation checks passed after this change.

## Phase 7 Dashboard Cursor and Registered Teams (v7.0)
**Date:** 2026-12-20

### Local Checks
- Frontend production build: passed.
- `GET /api/teams/search?limit=50&offset=0`: `200`, currently returns two open teams; none have completed final registration.
- Dashboard route and API proxy remain available on ports 3000 and 5000.

### Remote Database Checks
- Invite-code column query: passed; values exist on existing teams.
- `getMyTeams(4)` service query: passed; returns an existing team, roster, and invite code without printing sensitive values.
- `rpc_join_team_by_code` with that existing member's team code: returned `23505` for existing event membership as expected, without changing membership.

## Phase 8 Leader Team Deletion
### Checks
- Frontend production build: passed.
- Backend `node --check` for the modified team controller and service: passed.
- Backend `node --test src/modules/teams/teams.validation.test.js`: passed (2 tests).
- The approved migration was applied through the authenticated Supabase SQL Editor.
- Read-only `pg_get_functiondef('public.rpc_delete_team(integer, integer)'::regprocedure)` verification passed. It confirmed the live function enforces leader-only deletion, blocks registered teams, and transactionally removes pending requests, memberships, and the open team.
- No live team was deleted as a test; remote destructive behavior was not exercised against real student data.

## Phase 9 Team Registration
### Checks
- Frontend production build: passed.
- Backend service/controller syntax checks and existing team validation tests: passed (2 tests).
- Live team directory currently returns two open HackBox teams with member counts 2 and 1. No registered teams were returned.
- Remote registration was not triggered; no live team status was changed during verification.

## Phase 10 Registration Welcome Emails
### Checks
- Frontend production build: passed.
- Backend `node --check` for email, team service, controller, and routes: passed.
- `node --test src/modules/teams/team-registration.email.test.js src/modules/teams/teams.validation.test.js`: passed (5 tests), including team ID/event content, HTML escaping, and one email per recipient in the Resend batch.
- Live email delivery was not attempted because no Resend account or credentials are configured.

## Phase 11 Admin Console API
### Checks
- Not run in this change. The new admin endpoints need route/controller tests and must be exercised against the deployed backend before production use, as required by the repository instructions.
- No production backend deployment or remote admin route calls were made.

## Phase 12 Cloudflare Workers Adapter
### Checks
- `node --test`: passed (7 tests), including Worker binding reads and existing team-registration email behavior.
- `npm run cf:deploy:dry-run`: passed with Wrangler 4.176.0; the Worker bundle completed at approximately 2.8 MB before gzip.
- Local Worker smoke test `GET /api/health`: passed (`200`, success response).
- Frontend `npm run build`: passed (TypeScript check and Vite production build).
- No production Worker deployment, DNS change, Supabase write, or remote endpoint request was performed.

## Phase 13 - Mayday Individual Registration and Dashboard Routing
### Local Checks
- Backend syntax checks for the changed team routes, controller, service, and registration email: passed.
- `node --test`: passed (10 tests), including Mayday registration email content and event validation.
- Published frontend `npm run build`: passed (TypeScript and Vite production build).
- `POST /api/teams/mayday/register` remote validation is pending. The required migration has not been applied, and no live registration was created.
- Login redirect behavior was checked in source: production account flows now target `https://dashboard.resurrection2k27.tech/` rather than `/dashboard/dashboard`.
- Local `POST /api/teams/mayday/register` without a session returned `401`, confirming the route is mounted and protected; a successful remote registration remains untested.

## Phase 14 Local Cookie Authentication
- `node --check` for auth controller, auth service, middleware, and app: passed.
- `node --test`: passed (15 tests), including credentialed CORS and cookie parsing/set/clear behavior.
- No remote sign-in was attempted and no Supabase data was changed.
- Login credentials are still rejected by Supabase as `invalid_credentials`; this requires the correct registered email/password. No password was requested or logged.

## Phase 15 Auth, Dashboard, and Production Verification
**Date:** 2026-12-24

### Local Checks
- Frontend `npm run build`: passed (TypeScript and Vite production build).
- Backend `node --test` from `Resurrection.Backend-main`: passed (15 tests).
- Backend `npm run cf:deploy:dry-run`: passed with `FRONTEND_URL=https://login.resurrection2k27.tech`.
- Local API `GET /api/health`: `200`; frontend proxy `GET http://localhost:3000/api/health`: `200`.
- Frontend `GET /`, `/dashboard`, `/auth/callback`, and `/auth/reset-password` on port 3000: each `200`.
- Invalid `POST /api/auth/register` and missing-input `POST /api/auth/login`: each returned `400` validation JSON; no account was created and no login credentials were tried.
- Local Google and GitHub `POST /api/auth/oauth/url`: each returned `200` with `http://localhost:3000/auth/callback`. Supabase Auth accepted both `http://localhost:3000/auth/callback` and `http://localhost:3000/auth/reset-password` (authorize endpoint returned `302` to Google).

### Production Checks
- Production Google and GitHub OAuth URL endpoints returned `200`, targeted `https://login.resurrection2k27.tech/auth/callback`, and Supabase Auth returned `302` to `accounts.google.com` and `github.com`, respectively.
- Production API and local `.env` use the same Supabase project host.
- Bounded production team discovery (`limit=1`) for `dd`, `hk`, and `mp` returned `200`; all three currently returned zero teams. This verifies the event filters only, not authenticated registration.
- Before the direct upload, the latest reported Pages Git deployment (source `66232dd`) and the custom domains both served `/assets/index-BejqFwZX.js`; this did not contain the new dashboard participant chunk.
- After direct Pages deployment `39c05989`, `dashboard.resurrection2k27.tech`, `login.resurrection2k27.tech`, `resurrection2k27.tech`, and the deployment `pages.dev` hostname all returned `200` with `/assets/index-p7nsTJkd.js`. The deployed participant chunk includes the email-verification guidance and all three competition names; the planetarium chunk includes reduced-motion support.
- Production callback and reset routes returned `200` and served the newly deployed bundle.

### Not Verified / Not Deployed
- Read-only Supabase checks returned `200` for `users`, `registeredteams`, `teammembers`, and `teamrequest`; the exposed core RPC paths are present, while `rpc_register_mayday` is absent.
- `supabase projects list` could not run because the CLI requires a human to authenticate with `supabase login`. No migration was applied. Authenticate with an account authorized for project `khzbsnqcyhuwnnfgunov`, and provide the database password via secure local configuration if the CLI requests it; otherwise run only the Mayday migration through the authenticated project SQL Editor.
- No account-specific production `POST /api/auth/login` response was captured, so the state of the affected account (confirmed or unconfirmed) remains unknown. End-to-end login, resend-email delivery, password-reset email delivery, and OAuth callback token exchange need a dedicated QA account/mailbox.
- The Mayday migration was not applied, and the authenticated `POST /api/teams/mayday/register` endpoint was not tested remotely. Do not claim Mayday registration works until the schema/RPC and endpoint are verified.
- The API Worker was not deployed in this phase.
