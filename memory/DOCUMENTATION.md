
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
