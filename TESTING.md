# Testing

## Auth registration and password reset — 2026-12-24

### Changes under test

- Supabase project email confirmation disabled at the user's request.
- Registration now persists a Supabase signup session in the standard HttpOnly cookies and returns the user to the frontend.
- Login UI now offers **Forgot password?** without the resend-confirmation action.

### Results

- Supabase dashboard setting: **Confirm email** is off; save completed successfully.
- Supabase URL Configuration now visibly lists `http://localhost:3000/auth/callback`, `http://localhost:3000/auth/reset-password`, and `https://login.resurrection2k27.tech/auth/reset-password`; the three prior entries were preserved.
- Existing account check after the duplicate signup attempt: one matching auth account, provider `google`; no duplicate account/identity was created.
- Manual login with the supplied password: HTTP 401 `invalid_credentials`; the account was already email-confirmed, so this was not a confirmation failure.
- Password reset request from localhost: accepted by the application; user reports the email arrived in Gmail. The user must open the link and set a password; the password itself is not collected here.
- `npm run build` in the frontend: passed (TypeScript build and Vite production bundle).
- Target backend suite: 18/18 passed, including mocked registration-session cookie and duplicate-signup response coverage.
- `npm run cf:deploy:dry-run`: passed.
- A repository-root recursive `node --test` also discovered tests under unrelated `optimization-compare`; those tests could not load its missing `express`/`zod` dependencies. Running only this backend project's tests passed.
- Cloudflare Worker deployed as version `388e23e8-59e3-4eba-abe4-3910019dff71`.
- Follow-up duplicate-signup fix deployed as Worker version `516b55dc-13a4-4398-91a3-7288a1e038c5`.
- Cloudflare Pages deployed as `https://7a236870.resurrection-platform.pages.dev`.
- After deployment, both `https://login.resurrection2k27.tech` and `https://dashboard.resurrection2k27.tech` served the new `index-Dv1bpFi_.js` and `ParticipantPortal-3aSM1a0H.js` bundle. The served participant chunk contains the Forgot password UI and no resend-verification UI.

### Route results — Auth flow v2026-12-24.2

#### `GET /api/health`

- Local `http://localhost:5000/api/health`: 200, `success: true`.

#### `POST /api/auth/register`

- Local invalid-input smoke test (`{}`): 400 with validation errors for `fullName`, `email`, `password`, and `collegeName`.
- Unit tests: session response sets both auth cookies and returns the user; no-session response sets no cookies and gives neutral guidance.
- Earlier local-browser signup against the connected Supabase project returned the confirmation notice; read-only account verification showed no duplicate account.
- Production invalid-input smoke test: 400. A successful new-account test was intentionally not performed to avoid creating a disposable user in production; the session path is covered by the backend unit test.
- Supplied-account registration attempt: Supabase returned `user_already_exists` (422). No account was created. After the response fix, localhost and production both return HTTP 400 with neutral Forgot password/provider guidance rather than the backend-log message.

#### `POST /api/auth/login`

- Local browser attempt using the supplied password: Supabase returned `invalid_credentials`; HTTP 401. The account is confirmed and Google-only, so use Google or complete the password reset.
- Repeated localhost manual-login attempt after disabling email confirmation still returned HTTP 401 `invalid_credentials`; disabling confirmation did not add a password identity to the existing Google account.

#### `POST /api/auth/forgot-password`

- Local request was accepted and the user confirmed the reset email arrived in Gmail. The link's configured redirect is `${FRONTEND_URL}/auth/reset-password`; the actual password update/login remains user-operated.
- Production invalid-input smoke test: 400. No second email was sent during production endpoint checks.

#### `POST /api/auth/oauth/url`

- Local Google and GitHub URL generation both returned `redirect_to=http://localhost:3000/auth/callback`.
- Production Google and GitHub URL generation both returned `redirect_to=https://login.resurrection2k27.tech/auth/callback`.
- Provider authentication itself was not completed in this phase.

## Two-member Deep Space Debug teams — 2026-12-24

- `node --test src/modules/teams/teams.validation.test.js src/modules/teams/team-registration.email.test.js`: 10/10 passed, including Deep Space Debug at two members and the then-current Hack Box/Mayday minimums.
- Frontend `npm run build`: passed TypeScript compilation and Vite production bundling.
- Backend `npm run cf:deploy:dry-run`: passed.
- No production registration request was sent: finalizing a live team changes its status and cannot be safely undone.
- The database constraint was updated separately, as recorded below; no registration rows were edited by the migration.

## Live `check_team` constraint migration — 2026-12-24

- Confirmed the live constraint only allowed registered Deep Space Debug teams with 3 or 4 members; this caused the reported check-constraint error for a two-member team.
- Applied the approved migration through the authenticated Supabase SQL Editor. Supabase reported `Success. No rows returned.`
- Post-apply `pg_get_constraintdef` verification returned the live `check_team` definition, confirming registered Deep Space Debug allows 2, 3, or 4 members. At that point Hack Box remained 2–3 and Mayday Protocol remained one.
- Backend team tests passed 10/10; the Worker dry-run passed and production Worker version `fc4f5ada-0d8d-47eb-927a-b37ac2a05db3` deployed. Production `/api/health` returned HTTP 200.
- Cloudflare Pages production deployment for frontend commit `cba98e2` is active. Both custom domains returned HTTP 200 and served the updated participant portal and planetarium chunks, including the Deep Space Debug 2–4 team label.
- No production team was finalized during this check.

## Hack Box solo and two-member teams — 2026-12-24

- The read-only pre-migration count query returned no Hack Box team rows.
- Applied `20261224171100_allow_solo_hack_box_teams.sql` through the authenticated Supabase SQL Editor; Supabase reported success.
- Post-apply `pg_get_constraintdef` confirmed Hack Box registered/open sizes are limited to 1 or 2, while Deep Space Debug remains 2–4 and Mayday Protocol remains one.
- A read-only check of `rpc_join_team_by_code`, `rpc_add_team_member`, and `rpc_join_team_from_request` confirmed each rejects adding a Hack Box member once the team has two.
- Backend team tests: 10/10 passed, including Hack Box's one-member minimum. Frontend production build and Worker dry-run passed.
- Worker version `779a9ff4-b4d3-4190-8480-762ea8cf90db` deployed; production `/api/health` returned HTTP 200.
- Cloudflare Pages production deployment for commit `410d22b` is active. Both app domains return HTTP 200 and serve the participant bundle with a one-member Hack Box minimum and the 1–2 team label.
- No production registration rows were created, finalized, or edited.

## Admin registrations endpoint

- Added the admin-session-protected `GET /api/admin/registrations` route. It combines Supabase Auth accounts with application profile fields linked by `auth_id`; it does not expose the roster without an admin session.
- Backend tests: 12/12 passed, including profile/provider mapping, empty identity fallback, explicit invalid-response handling, and the existing team registration cases.
- Local `GET http://localhost:5000/api/admin/registrations` without a token returns JSON HTTP 401 instead of the prior missing-route 404.
- Worker dry-run passed. Commit `338f4e3` was pushed to `main` and deployed as Worker version `d33dfbf1-0a71-4436-80f4-2cf21610c2ac`.
- Production `GET https://api.resurrection2k27.tech/api/admin/registrations` without a token returns JSON HTTP 401; production `/api/health` returns HTTP 200.
- The authenticated registration payload was not queried during verification, to avoid retrieving participant personal data unnecessarily.

## API health and inactivity report — 2026-12-24

### Routes

- `GET /api/health`: probes Supabase with one read-only `users.id` lookup capped at one row; returns `200` when reachable or `503` when unavailable.
- `GET /api/health/inactivity`: returns the same health and inactivity report for monitoring clients.
- `GET /health` and `GET /`: retain their compatibility aliases and use the enhanced health response.

### Local verification

- `node --test` in the standalone Worker repository: 27/27 passed.
- `node --test` in the mirrored backend used by the main site CI: 26/26 passed.
- `npm run cf:deploy:dry-run`: passed with Wrangler 4.176.0.
- Local `GET http://127.0.0.1:5010/api/health` against the configured Supabase project returned `200`, `api.status=healthy`, and `supabase.status=healthy`.
- Unit tests confirmed the probe requests only one `users.id` value, propagates database errors to the controller, returns `503` on database failure, and does not expose database error details.
- No schema changes or database writes were made.

### Production verification

- Cloudflare Worker version `7002578c-f6c8-4332-b2f2-fce97dc96a10` deployed successfully.
- Production `GET https://api.resurrection2k27.tech/api/health`: `200`, `api.status=healthy`, `supabase.status=healthy`.
- Production `GET https://api.resurrection2k27.tech/api/health/inactivity`: `200` with the seven-day policy, while explicitly reporting that Supabase's exact inactivity clock and last-activity timestamp are not observable through the project API.
- No Supabase plan, schema, table, function, or data changes were made.
