# Documentation

## Auth registration and reset flow — 2026-12-24

- Supabase Auth's project-wide **Confirm email** setting was disabled in the authenticated dashboard at the user's explicit request. This removes the email-confirmation gate for new email/password signups; it also means signup no longer proves control of the supplied mailbox.
- After separate user approval, the Supabase redirect allow-list was updated to include `http://localhost:3000/auth/callback`, `http://localhost:3000/auth/reset-password`, and `https://login.resurrection2k27.tech/auth/reset-password`. Existing redirect entries were preserved.
- When signup returns a Supabase session, `/api/auth/register` now sets the same HttpOnly auth cookies as login and returns the signed-in user. The frontend routes that session to `/dashboard` rather than dropping it at the login screen.
- When signup returns no session (including an existing-account response), the API/frontend use neutral guidance to avoid exposing account existence. The login page exposes only **Forgot password?**; resend-confirmation UI was removed.
- Duplicate signup errors now return neutral recovery/provider guidance instead of the misleading "Check backend logs" message; account existence is not stated in the response.
- Password reset remains email-based and redirects to `${FRONTEND_URL}/auth/reset-password`. The user confirmed receipt of the reset email; completing the password update and login remains a user-operated step.
- The participant dashboard's pending-profile notice now describes profile validation, not email confirmation.
- Backend commit `424e796` was pushed to `main` and deployed to the Cloudflare Worker as version `388e23e8-59e3-4eba-abe4-3910019dff71`.
- Duplicate-signup response fix commit `c0bff4e` was pushed to `main` and deployed to Worker version `516b55dc-13a4-4398-91a3-7288a1e038c5`.
- Frontend commit `dfca4fd` was pushed to `main` and deployed to Cloudflare Pages project `resurrection-platform`; both `login.resurrection2k27.tech` and `dashboard.resurrection2k27.tech` serve the new bundle.

No Supabase tables, functions, or schema were changed in this phase.

## Two-member Deep Space Debug teams — 2026-12-24

- Deep Space Debug team finalization now accepts two joined members; the participant portal button and minimum-members message use the same threshold.
- Backend finalization validation also uses a two-member minimum, preventing a UI-only success followed by an API rejection.
- Hack Box can be finalized with one or two members; Mayday Protocol remains individual registration at one participant.
- The application-code change did not alter Supabase schema, RPCs, or production data; the separately approved constraint migration is recorded below.

## Deep Space Debug two-member registration constraint — 2026-12-24

- The live `public.registeredteams.check_team` constraint rejected a registered Deep Space Debug team with two members, even after the UI and backend minimum were lowered.
- Added migration `20261224130000_allow_two_member_deep_space_debug.sql` to permit registered Deep Space Debug teams with 2–4 members. That migration left Hack Box, Mayday Protocol, and open-team capacity rules unchanged.
- Applied through the authenticated Supabase SQL Editor after explicit user approval; the migration changes the constraint and does not edit table rows.
- Verified the live constraint with `pg_get_constraintdef`; registered Deep Space Debug members are now limited to 2, 3, or 4, with the Hack Box, Mayday Protocol, and open-team rules retained.
- No production team was finalized as a test.

## Hack Box team size — 2026-12-24

- The participant portal already described Hack Box as a team of 1–2, but its finalization controls and backend required two members.
- Updated frontend and backend finalization validation to allow a solo Hack Box team.
- Added migration `20261224171100_allow_solo_hack_box_teams.sql` to allow Hack Box teams of 1–2 members and reject a third member through the database RPCs.
- The authenticated Supabase SQL Editor applied the migration after a read-only check found no existing Hack Box team rows. The live constraint and capacity guards were verified; no user or team rows were changed.

## API health and Supabase inactivity report — 2026-12-24

- `/api/health` now verifies the API and performs a bounded, read-only Supabase query (`users.id`, limit 1). `/api/health/inactivity` exposes the same report for monitoring clients; legacy `/health` and `/` aliases remain.
- Successful checks return HTTP 200. If Supabase is unavailable, the endpoint returns HTTP 503 with API and Supabase status fields, a timestamp, and no database error details.
- The inactivity report states the documented seven-day Free Plan low-activity window, but marks the actual last-activity time and pause estimate as unavailable because Supabase does not expose that timer through the project API.
- This endpoint is a connectivity check, not a supported keep-awake mechanism. Supabase documents upgrading to Pro as the way to guarantee no inactivity pause. No project plan or billing setting was changed.
- Backend commit `4847fa0` was pushed to `main` and deployed to the Cloudflare Worker as version `7002578c-f6c8-4332-b2f2-fce97dc96a10`.
- No Supabase schema, table, function, or data was changed.
