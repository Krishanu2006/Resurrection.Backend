# Resurrection Backend

Backend API service for the **Resurrection** event management platform, built with Node.js (v22), Express.js 5, and Supabase (PostgreSQL + Auth).

The backend follows a modular route → validation → controller → service architecture, with PostgreSQL RPC functions handling multi-table mutations inside ACID transactions.

---

## 1. Technology Stack

| Technology | Purpose |
|---|---|
| Node.js 22 | JavaScript runtime |
| Express.js 5 | Backend REST API framework |
| Supabase Auth | Email/password & OAuth authentication |
| Supabase PostgreSQL | Relational database & transactional RPCs |
| Zod | Request payload & query validation |
| Helmet & CORS | HTTP security headers & cross-origin support |

---

## 2. Project Structure

```text
Resurrection.Backend/
├── src/
│   ├── config/
│   │   ├── env.js
│   │   └── supabase.js
│   ├── middleware/
│   │   └── auth.middleware.js
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── teams/
│   │   └── requests/
│   ├── utils/
│   │   └── http.js
│   ├── app.js
│   └── server.js
├── supabase/
│   └── migrations/
│       ├── 20261218123225_init_phase1_schema.sql
│       └── 20261218123751_phase2_grants_and_rpcs.sql
├── prompt/
│   ├── RULES.md
│   ├── SCHEMA.md
│   └── UPDATE.md
├── memory/
│   ├── DOCUMENTATION.md
│   └── TESTING..md
└── package.json
```

---

## 3. Environment & Setup

Configure `src/.env`:

```env
PORT=5000
NODE_ENV=development
SUPABASE_URL=your_supabase_project_url
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
SUPABASE_SECRET_KEY=your_supabase_secret_key
FRONTEND_URL=http://localhost:5173
```

Install dependencies and run:

```bash
npm install
npm run dev
```

Health check endpoints:
- `GET /`
- `GET /health`
- `GET /api/health`

---

## 4. Database Schema & Events

Two events are supported:
- **`dd`** (Dead Space Debug): `open` (< 5 members), `registered` (3 or 4 members)
- **`hk`** (HackBox): `open` (< 4 members), `registered` (2 or 3 members)

Tables (see `prompt/SCHEMA.md`):
- `users`: `id`, `auth_id` (FK `auth.users`), `name`, `phone` (10 digits, immutable), `mail` (immutable), `college`, `utype` (`admin` | `validated` | `unvalidated`)
- `registeredteams`: `id`, `name`, `leader_id`, `event` (`dd` | `hk`), `status` (`open` | `registered`), `members`, `check_team` constraint
- `teammembers`: `(user_id, team_id)` PK, `event`, `role` (`leader` | `member`), `UNIQUE (user_id, event)`
- `teamrequest`: `id`, `tid`, `req_from`, `status` (`approved` | `pending` | `rejected`), `UNIQUE (tid, req_from)`

> **Note:** `admin` user CRUD is intentionally not exposed via HTTP endpoints.

---

## 5. API Endpoints

### Auth (`/api/auth`)
- `POST /api/auth/register` — Register with email/password
- `POST /api/auth/login` — Email/password login
- `POST /api/auth/refresh` — Refresh session
- `POST /api/auth/logout` — Logout (protected)
- `GET /api/auth/me` — Current Supabase Auth user (protected)
- `POST /api/auth/forgot-password` / `POST /api/auth/reset-password` / `POST /api/auth/resend-verification`
- `POST /api/auth/oauth/url` / `POST /api/auth/oauth/session`

### Users (`/api/users`) — Authenticated
- `POST /api/users` — Create application user linked to Supabase Auth
- `GET /api/users/me` — Get current user profile and team memberships
- `PATCH /api/users/me` — Update `name` and/or `college` (`phone` and `mail` are immutable)
- `DELETE /api/users/me` — Delete user (transactional; blocked if leading a team with `members > 1`, cascades solo teams)

### Teams (`/api/teams`)
- `GET /api/teams/open` — List open teams (supports `?event=dd|hk&limit=&offset=`)
- `GET /api/teams/search` — Search teams (`?q=&event=&status=&limit=&offset=`)
- `GET /api/teams/my` — List current user's teams (authenticated)
- `GET /api/teams/:teamId` — Get team details & member list (authenticated)
- `POST /api/teams` — Create team (`open`, `members = 1`, caller becomes `leader`)
- `PATCH /api/teams/:teamId` — Update team name (leader only, while `open`)
- `POST /api/teams/:teamId/register` — Finalize team registration (`open` → `registered`, leader only, validated by `check_team`)
- `POST /api/teams/:teamId/members` — Add member directly (leader only, transactional)
- `DELETE /api/teams/:teamId/members/:userId` — Remove member or leave team (leader or self, transactional)
- `DELETE /api/teams/:teamId` — Delete team (leader only, allowed only when `members = 1`, transactional)

### Team Requests (`/api/requests`) — Validated Users
- `POST /api/requests` — Send join request to an `open` team (`{ tid }`)
- `GET /api/requests/my` — List requests sent by current user
- `GET /api/requests/team/:teamId` — List requests for a team (leader only)
- `POST /api/requests/:requestId/approve` — Approve request and add user to team (leader only, transactional)
- `POST /api/requests/:requestId/reject` — Reject pending request (leader only)
- `DELETE /api/requests/:requestId` — Delete own pending request (requester only)
