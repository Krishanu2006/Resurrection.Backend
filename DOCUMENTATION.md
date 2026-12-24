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
- Hack Box remains at two members and Mayday Protocol remains individual registration at one participant.
- No Supabase schema, RPC, or production data was changed.
