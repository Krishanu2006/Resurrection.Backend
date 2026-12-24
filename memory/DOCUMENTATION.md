
## Phase 1 — Backend Cleanup & Initial Database Schema
**Date:** 2026-12-18

### What Was Achieved
1. **Removed Frontend Serving from Express:**
   - Updated `src/app.js` to remove `express.static` serving `../frontend`, `sendFrontend`, `/auth/callback`, and `/auth/reset-password` HTML routes. The application now serves strictly as a backend JSON API.
2. **Decoupled `profiles` Table from Auth Module:**
   - Updated `src/modules/auth/auth.routes.js`, `src/modules/auth/auth.controller.js`, and `src/modules/auth/auth.service.js` to remove `profiles` table queries (`getOrCreateUserProfile`, `updateUserProfile`, `saveProfile`, `PUT /api/auth/profile`).
3. **Migrated Remote Supabase Schema (`supabase/migrations/20261218123225_init_phase1_schema.sql`):**
   - Dropped legacy `public.profiles` table (`DROP TABLE IF EXISTS public.profiles CASCADE`).
   - Created `public.users` (with `auth_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE`), `public.registeredteams`, `public.teammembers`, and `public.teamrequest` with all constraints and indexes.
   - Pushed migration to remote Supabase project `khzbsnqcyhuwnnfgunov` via `npx supabase db push --remote --yes`.

### Why It Was Needed
- Transition the project from a hybrid frontend+profiles template into a pure Express backend aligned with `prompt/SCHEMA.md` and `prompt/UPDATE.md` before building Phase 2 routes.

## Phase 2 — Role-Segregated API Routes & Transactional RPCs
**Date:** 2026-12-18

### What Was Achieved
1. **Database Grants & Transactional RPCs (`supabase/migrations/20261218123751_phase2_grants_and_rpcs.sql`):**
   - Granted `service_role` privileges on `public.users`, `public.registeredteams`, `public.teammembers`, `public.teamrequest`, and their sequences.
   - Created 6 PostgreSQL `SECURITY DEFINER` RPC functions (`rpc_create_team`, `rpc_join_team_from_request`, `rpc_add_team_member`, `rpc_remove_team_member`, `rpc_delete_team`, `rpc_delete_user`) so all multi-table mutations execute atomically inside database transactions.
2. **Environment & Role Middleware:**
   - Normalized `SUPABASE_URL` in `src/config/env.js` to strip trailing `/rest/v1/`.
   - Added `attachAppUser` and `requireValidatedUser` in `src/middleware/auth.middleware.js`, plus shared `validateInput` and `handleDbError` helpers in `src/utils/http.js`.
3. **API Modules:**
   - `src/modules/users`: `POST /api/users`, `GET /api/users/me`, `PATCH /api/users/me` (immutable `phone` & `mail`), `DELETE /api/users/me` (blocks if leading a team with `members > 1`, cascades solo teams). Admin user CRUD is intentionally not exposed via HTTP.
   - `src/modules/teams`: `GET /api/teams/open`, `GET /api/teams/search`, `GET /api/teams/my`, `GET /api/teams/:teamId`, `POST /api/teams`, `PATCH /api/teams/:teamId`, `POST /api/teams/:teamId/register`, `POST /api/teams/:teamId/members`, `DELETE /api/teams/:teamId/members/:userId`, `DELETE /api/teams/:teamId` (only when `members = 1`).
   - `src/modules/requests`: `POST /api/requests`, `GET /api/requests/my`, `GET /api/requests/team/:teamId`, `POST /api/requests/:requestId/approve`, `POST /api/requests/:requestId/reject`, `DELETE /api/requests/:requestId`.

### Why It Was Needed
- Implements all 12 core team/user/request workflows from `prompt/UPDATE.md` with strict role segregation, database-level transaction safety, and event registration constraints (`dd`: 3–4 members, `hk`: 2–3 members).

## Phase 3 — Frontend Participant Portal Integration
**Date:** 2026-12-20

### What Was Achieved
1. Added a frontend API client for the existing Express auth, profile, team-discovery, team-creation, and join-request routes.
2. Added a themed Participant Portal for registration, login, profile completion, open-team discovery, team creation, and join requests.
3. Configured the Vite development server to proxy `/api` requests to the backend without adding direct Supabase access to the browser.
4. Kept all authorization, validation, and persistence in the existing backend. No backend route or database schema was changed.

### Why It Was Needed
- The supplied frontend previously had no participant-facing connection to the backend. The portal connects existing application workflows while retaining the staging site's visual system and the backend's integrity boundaries.

## Phase 4 — Google and GitHub OAuth
**Date:** 2026-12-20

### What Was Achieved
1. Added Google and GitHub sign-in actions that request authorization URLs from the existing `/api/auth/oauth/url` route.
2. Added an SPA callback handler that removes provider tokens from the URL, verifies the access token using `/api/auth/oauth/session`, and only then stores the session.
3. Corrected the local `FRONTEND_URL` callback origin to `http://localhost:3000`; aligned the documented and default frontend origin with the Vite development port.
4. No database schema or Supabase migration was changed.

### Why It Was Needed
- The backend OAuth endpoints already existed, but the frontend had no provider sign-in buttons or callback handling. The configured local callback also pointed to the backend port, which does not serve the SPA callback route.

### Deployment Requirement
- Configure Google and GitHub provider credentials in Supabase Auth, allow the frontend callback URL in Supabase redirect settings, and set `FRONTEND_URL` to the deployed frontend origin.

## Phase 5 — Student Team Dashboard and Invite-Code Joining
**Date:** 2026-12-20

### What Was Achieved
1. Added a participant dashboard with separate create-team and join-by-code forms, plus a roster showing each member's name and college.
2. Creating a team now returns a persistent invite code that the leader can copy and share. Teammates sign up, verify their account, complete their profile, then join with that code.
3. Added authenticated `POST /api/teams/join`, backed by `rpc_join_team_by_code` so membership insertion and member-count updates are atomic.
4. Added `invite_code` to `public.registeredteams` and backfilled existing teams through `supabase/migrations/20261220100000_team_invite_codes.sql`.

### Why It Was Needed
- The previous participant portal offered team discovery and join requests but no leader-managed workflow for creating a team and inviting teammates directly. The invite-code flow reuses authenticated student profiles and the existing team membership constraints.

### Database Deployment Requirement
- The migration `supabase/migrations/20261220100000_team_invite_codes.sql` was applied through the authenticated Supabase SQL Editor for project `khzbsnqcyhuwnnfgunov` after explicit user approval.

## Phase 6 — Login Dashboard Navigation and Live Schema Diagnosis
**Date:** 2026-12-20

### What Was Achieved
1. Login now navigates directly to `/dashboard`, including when the student needs to finish creating their application profile. OAuth success also navigates to the dashboard.
2. The dashboard renders as a full page and remains available after refresh; signing out returns the student to the main site.
3. Confirmed from the running Express logs that the dashboard's `500` is caused by the live database missing `registeredteams.invite_code`.
4. The create-team API now explains the existing one-team-per-event constraint in student-friendly language, and the dashboard disables creation for events where the student already has a team.
5. The user approved applying the migration remotely. The CLI remained unauthenticated, so the migration was applied via the user's authenticated Supabase SQL Editor.

### Why It Was Needed
- Login previously left students inside a modal rather than navigating to a dashboard. The missing live invite-code schema also prevents the roster query and therefore hides team codes even if a create request already succeeded.
- The database's `UNIQUE (user_id, event)` membership rule means a student already on an HK team cannot create or join another HK team; surfacing that rule avoids confusing duplicate requests.

### Deployment Blocker
- The schema migration is now applied. Continue authenticated create/join HTTP endpoint verification with a signed-in student session before release.

## Phase 7 — Dashboard Cursor and Registered-Team Listing
**Date:** 2026-12-20

### What Was Achieved
1. Restored the Rocky custom cursor on the standalone dashboard route.
2. Added a public, bounded team-directory query for up to 50 teams across both `open` and `registered` statuses.
3. Kept team discovery limited to team name, event, registration status, and member count; invite codes remain in authenticated My Teams.

### Why It Was Needed
- The standalone dashboard returned before mounting the Rocky cursor, and the dashboard did not include a view of teams whose registration was finalized.

### Database Scope
- No additional schema changes. The approved invite-code migration was applied in the authenticated Supabase UI.

## Phase 8 — Leader Team Deletion
**Date:** 2026-12-20

### What Was Achieved
1. Added a leader-only dashboard action for deleting an open team, with an explicit confirmation that the whole team and all memberships will be removed.
2. Deleting the team removes pending join requests and all team memberships, freeing every teammate to join another team.
3. Registered teams remain protected from deletion.
4. Added migration `supabase/migrations/20261220110600_allow_open_team_dissolution.sql` to update the existing transactional RPC with these rules.

### Deployment Requirement
- The new migration was applied to the remote Supabase database through the authenticated SQL Editor after the user approved it. `pg_get_functiondef` confirmed the live RPC requires the caller to be leader, blocks non-open teams, and deletes join requests, memberships, and the team atomically.

## Phase 9 — Finalize Team Registration
**Date:** 2026-12-20

### What Was Achieved
1. Added a leader-only dashboard action to finalize an open team's registration by calling the existing authenticated API endpoint.
2. The dashboard shows event-specific minimum member counts and prevents finalization below the database requirements: 2 for HackBox and 3 for Dead Space Debug.
3. The backend now returns an explicit validation message for teams below the minimum instead of exposing a database constraint error.

### Behavior
- Finalized teams transition from `open` to `registered`, can no longer accept new members, and cannot be deleted.

## Phase 10 — Team Registration Welcome Emails
**Date:** 2026-12-20

### What Was Achieved
1. Added personalized welcome email generation containing each member's name, event, team name, and team ID.
2. Added Resend batch delivery to each current member's verified app email; the API reports partial delivery explicitly.
3. Registration now refuses to finalize if Resend credentials and the verified sender address are not configured.
4. Added environment setup documentation for `RESEND_API_KEY` and `RESEND_FROM_EMAIL`.

### Deployment Requirement
- Create/configure a Resend account, verify a sender domain, and set both environment variables in the backend environment before finalizing teams.

## Phase 11 � Admin Console API
**Date:** 2026-12-20

### What Was Achieved
1. Added backend-configured admin sign-in at `POST /api/admin/login` with a signed, expiring bearer session.
2. Added an admin-protected paginated team roster at `GET /api/admin/teams`, including member name, email, phone, college, and role.
3. Added `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_TOKEN_SECRET` environment settings. Credentials remain server-side and are not embedded in the frontend bundle.
4. Connected the admin page to the protected roster API and added full roster CSV export.

### Deployment Requirement
- Set the three admin environment variables in the deployed backend secret store. Restrict login attempts at the API edge and test both admin routes against the deployed backend before enabling access to real participant data.
- The current local `.env` uses the administrator email and password supplied in this conversation, plus a locally generated signing secret. Do not copy the local signing secret into source control.

## Phase 12 — Cloudflare Workers Deployment Adapter
**Date:** 2026-12-20

### What Was Achieved
1. Added `src/worker.js` to run the existing Express application through Cloudflare's Node.js HTTP server compatibility layer.
2. Made environment configuration read Cloudflare Worker bindings lazily, and Supabase clients are created only when first used. Local Node startup still loads `.env` and validates its required Supabase settings.
3. Added Wrangler configuration and deployment scripts for the separate `api.resurrection2k27.tech` custom domain. Secrets remain external to source control.
4. Restricted API CORS response origins to the configured frontend and local development origins.

### Why It Was Needed
- The user selected Cloudflare Workers as the API hosting target while preserving the existing Express service and routes. Lazy binding reads make Worker secrets available without changing the route, controller, service, or database model.

### Deployment Requirements
- Add all production Supabase, Resend, and admin values as Cloudflare Worker secrets before deploying. Do not copy values from local `.env`.
- Deploy the API custom domain only after confirming Cloudflare account access and reviewing DNS impact. The existing `link-resurrection` Pages project is unrelated and must remain unchanged.
- Configure the separate frontend Pages deployment to use `https://api.resurrection2k27.tech/api`. No Supabase schema or migration change was made in this phase.

## Phase 13 - Mayday Individual Registration and Dashboard Routing
**Date:** 2026-12-24

### What Was Achieved
1. Added `POST /api/teams/mayday/register`, protected by the validated participant session. Its database RPC creates one registered Mayday entry and membership in one transaction, and returns the existing entry on repeat requests.
2. Added the `mp` event constraints for one-person entries and a Mayday registration confirmation email. Email delivery failure does not roll back the stored registration.
3. Added an individual Mayday registration action to the three-card dashboard and extended the admin event labels.
4. Changed production dashboard links to target the dashboard subdomain root, avoiding `/dashboard/dashboard`. Bumped the service worker cache version so the old cached shell is retired after deployment.

### Database Validation Status
- Migration `20261224120000_mayday_individual_registration.sql` is prepared locally and has not been applied. Apply it only after explicit validation because it alters live Supabase constraints and adds a service-role RPC.
- The new API route has not been tested against the remote backend; remote validation depends on applying the migration first.

## Phase 14 - Local Frontend/Backend Cookie Authentication Alignment
**Date:** 2026-12-24

### What Was Achieved
1. Aligned the local Express backend with the current frontend's HttpOnly cookie session contract for login, refresh, logout, and protected API requests.
2. Enabled credentialed CORS for localhost and the production app subdomains, while rejecting state-changing requests from unrelated browser origins.
3. Kept bearer-token authentication available for existing API clients. No database schema changes were made.

### Diagnostic Notes
- The local frontend and both backend configurations point to the same Supabase project host.
- Supabase still returns `invalid_credentials` for the submitted login. The API correctly returns 401 for that response; the current session/refresh 401s from an empty browser session are expected before successful login.

## Phase 15 - Auth Redirect, Dashboard Motion, and Production Bundle Verification
**Date:** 2026-12-24

### What Was Achieved
1. Updated the Worker `FRONTEND_URL` to `https://login.resurrection2k27.tech`, matching the production OAuth callback host observed from the live API and keeping signup confirmation, password recovery, and OAuth redirects on the configured account host.
2. Updated the shared `PlanetariumCanvas` to honor `prefers-reduced-motion`: it uses demand rendering, disables continuous rotation/parallax and shader-time animation, and applies planet selection immediately while preserving the click targets.
3. Published frontend commit `eee19f3` to GitHub `main`, then uploaded the validated `frontend/dist` to the `resurrection-platform` Pages project. Cloudflare's deployment list reported Git source `66232dd` while both its `pages.dev` host and the custom domains still served the old `index-BejqFwZX.js` entry; the direct upload resolved that artifact mismatch.
4. Confirmed the live local and production auth clients use the same Supabase project host. The local OAuth callback and password-reset redirect URLs were accepted by Supabase Auth.

### Remaining Validation
- No Supabase migration or API Worker deployment was performed. The Mayday migration changes live table constraints and adds a service-role RPC, so it remains gated on explicit user validation and authenticated Supabase access.
- Read-only Supabase REST metadata confirms `users`, `registeredteams`, `teammembers`, and `teamrequest` exist, the seven existing team/user RPCs are exposed, and `rpc_register_mayday` is absent.
- Supabase CLI authentication is unavailable in this environment. The user must authenticate `supabase login` with a project-authorized account (and provide the DB password through secure local configuration if requested), or run the exact migration from an authenticated Supabase Dashboard SQL Editor session.
- The account-specific production login response was not reproduced because no dedicated QA email/password account was available. Do not infer the account's confirmation state without its actual login response.
