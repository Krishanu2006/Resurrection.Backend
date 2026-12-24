# Schema changes

## Version 2026-12-24 — Auth configuration

- No database schema, table, constraint, or RPC changes.
- Supabase Auth project setting **Confirm email** was disabled through the authenticated dashboard after explicit user approval. This is project configuration, not a DDL migration.
- The authentication redirect allow-list was extended with the two requested localhost URLs and the production reset-password URL after explicit user approval; existing entries were preserved.
- Existing user/account rows were not modified by the setting change. The supplied account remains a single Google identity; no duplicate registration was created.
